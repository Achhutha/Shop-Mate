import mongoose from 'mongoose';
import { Product, StockReservation } from '../models/index.js';
import { fail } from '../utils/index.js';
import { logAudit } from './auditService.js';

function normalizeItems(items) {
  if (!Array.isArray(items) || !items.length) {
    fail(400, 'At least one item is required to reserve stock');
  }
  const merged = new Map();
  for (const item of items) {
    const productId = String(item?.product || item?.productId || '');
    const qty = Math.floor(Number(item?.qty));
    if (!mongoose.isValidObjectId(productId) || !Number.isFinite(qty) || qty <= 0) {
      fail(400, 'Invalid product or quantity in reservation request');
    }
    merged.set(productId, (merged.get(productId) || 0) + qty);
  }
  return [...merged.entries()].map(([product, qty]) => ({ product, qty }));
}

async function rollbackReserved(reserved) {
  for (const r of reserved) {
    await Product.updateOne({ _id: r.product }, { $inc: { reservedStock: -r.qty } });
  }
}

export async function reserveStock(userId, items, holdMinutes = 10) {
  const normalized = normalizeItems(items);
  const minutes = Number(holdMinutes);
  if (!Number.isFinite(minutes) || minutes <= 0) {
    fail(400, 'holdMinutes must be a positive number');
  }

  const reserved = [];
  try {
    for (const item of normalized) {
      const updated = await Product.updateOne(
        {
          _id: item.product,
          active: true,
          $expr: { $gte: [{ $subtract: ['$stock', { $ifNull: ['$reservedStock', 0] }] }, item.qty] },
        },
        { $inc: { reservedStock: item.qty } }
      );
      if (!updated.modifiedCount) {
        fail(409, 'One or more items are no longer available in the requested quantity');
      }
      reserved.push(item);
    }

    const expiresAt = new Date(Date.now() + minutes * 60 * 1000);
    const created = await StockReservation.create({
      user: userId,
      items: reserved,
      status: 'ACTIVE',
      expiresAt,
    });
    logAudit({
      user: userId,
      action: 'RESERVATION_CREATED',
      resource: 'StockReservation',
      resourceId: created._id,
      after: { status: 'ACTIVE', items: reserved, expiresAt },
    });
    return created;
  } catch (err) {
    await rollbackReserved(reserved);
    throw err;
  }
}

export async function releaseReservation(reservationId) {
  if (!mongoose.isValidObjectId(reservationId)) {
    fail(400, 'Invalid reservation ID');
  }

  const reservation = await StockReservation.findOneAndUpdate(
    { _id: reservationId, status: 'ACTIVE' },
    { $set: { status: 'RELEASED' } },
    { new: true }
  );
  if (!reservation) {
    fail(404, 'Active stock reservation not found');
  }

  for (const item of reservation.items) {
    await Product.updateOne(
      { _id: item.product, reservedStock: { $gte: item.qty } },
      { $inc: { reservedStock: -item.qty } }
    );
  }

  logAudit({
    user: reservation.user,
    action: 'RESERVATION_RELEASED',
    resource: 'StockReservation',
    resourceId: reservation._id,
    before: { status: 'ACTIVE' },
    after: { status: 'RELEASED', items: reservation.items },
  });

  return reservation;
}

export async function consumeReservation(reservationId, orderId) {
  if (!mongoose.isValidObjectId(reservationId)) {
    fail(400, 'Invalid reservation ID');
  }

  const reservation = await StockReservation.findOneAndUpdate(
    { _id: reservationId, status: 'ACTIVE' },
    { $set: { status: 'CONSUMED', ...(orderId ? { order: orderId } : {}) } },
    { new: true }
  );
  if (!reservation) {
    fail(404, 'Active stock reservation not found');
  }

  for (const item of reservation.items) {
    await Product.updateOne(
      { _id: item.product },
      { $inc: { stock: -item.qty, reservedStock: -item.qty, sold: item.qty } }
    );
  }

  logAudit({
    user: reservation.user,
    action: 'RESERVATION_CONSUMED',
    resource: 'StockReservation',
    resourceId: reservation._id,
    before: { status: 'ACTIVE' },
    after: { status: 'CONSUMED', orderId, items: reservation.items },
  });

  return reservation;
}

export async function cleanupExpiredReservations() {
  const expired = await StockReservation.find({
    status: 'ACTIVE',
    expiresAt: { $lte: new Date() },
  });

  let expiredCount = 0;
  for (const resDoc of expired) {
    const updated = await StockReservation.findOneAndUpdate(
      { _id: resDoc._id, status: 'ACTIVE' },
      { $set: { status: 'EXPIRED' } },
      { new: true }
    );
    if (!updated) continue;

    for (const item of updated.items) {
      await Product.updateOne(
        { _id: item.product, reservedStock: { $gte: item.qty } },
        { $inc: { reservedStock: -item.qty } }
      );
    }
    logAudit({
      user: updated.user,
      action: 'RESERVATION_EXPIRED',
      resource: 'StockReservation',
      resourceId: updated._id,
      before: { status: 'ACTIVE' },
      after: { status: 'EXPIRED', items: updated.items },
    });
    expiredCount += 1;
  }

  return expiredCount;
}
