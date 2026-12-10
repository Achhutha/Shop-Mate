import mongoose from 'mongoose';
import { Order, Product, Coupon, StockReservation, ORDER_STATUSES } from '../models/index.js';
import { fail } from '../utils/index.js';
import { consumeReservation, releaseReservation } from './reservationService.js';
import { logAudit } from './auditService.js';
import { emitStoreEvent } from './eventBus.js';

export const ALLOWED_TRANSITIONS = {
  PENDING_PAYMENT: ['PAID', 'PROCESSING', 'CANCELLED', 'EXPIRED'],
  PAID: ['PROCESSING', 'SHIPPED', 'CANCELLED', 'REFUNDED'],
  PROCESSING: ['SHIPPED', 'CANCELLED', 'REFUNDED'],
  SHIPPED: ['DELIVERED', 'CANCELLED', 'REFUNDED'],
  DELIVERED: ['REFUNDED'],
  CANCELLED: [],
  EXPIRED: [],
  REFUNDED: [],
};

export function validateTransition(fromStatus, toStatus) {
  if (!ORDER_STATUSES.includes(toStatus)) {
    fail(400, `Invalid order status: ${toStatus}`);
  }
  const allowed = ALLOWED_TRANSITIONS[fromStatus];
  if (!allowed) {
    fail(400, `Unknown current order status: ${fromStatus}`);
  }
  if (!allowed.includes(toStatus)) {
    fail(409, `Invalid order state transition from ${fromStatus} to ${toStatus}`);
  }
}

async function restoreConsumedStock(order) {
  for (const item of order.items) {
    await Product.updateOne(
      { _id: item.product },
      { $inc: { stock: item.qty, sold: -item.qty } }
    );
  }
  if (order.coupon) {
    await Coupon.updateOne(
      { code: order.coupon, used: { $gt: 0 } },
      { $inc: { used: -1 } }
    );
  }
}

export async function transitionOrderState(
  orderId,
  toStatus,
  { reason = '', source = 'system', metadata = {}, userId = null, req = null } = {}
) {
  if (!mongoose.isValidObjectId(orderId)) {
    fail(400, 'Invalid order ID');
  }

  const order = await Order.findById(orderId);
  if (!order) {
    fail(404, 'Order not found');
  }

  const fromStatus = order.status;
  validateTransition(fromStatus, toStatus);

  const now = new Date();
  const setFields = {
    status: toStatus,
    ...metadata,
  };

  if (toStatus === 'PAID') {
    setFields.paymentStatus = 'Paid';
    if (!setFields.paidAt) setFields.paidAt = now;
  } else if (toStatus === 'DELIVERED' && order.paymentMethod === 'COD') {
    setFields.paymentStatus = 'Paid';
    if (!setFields.paidAt) setFields.paidAt = now;
  } else if (toStatus === 'CANCELLED' && order.paymentStatus === 'Paid') {
    setFields.paymentStatus = 'Refund Pending';
  } else if (toStatus === 'REFUNDED') {
    setFields.paymentStatus = 'Refunded';
  }

  const updatedOrder = await Order.findOneAndUpdate(
    { _id: order._id, status: fromStatus },
    {
      $set: setFields,
      $push: {
        stateHistory: {
          from: fromStatus,
          to: toStatus,
          reason: String(reason || '').slice(0, 300),
          source: String(source || 'system').slice(0, 60),
          changedAt: now,
        },
        history: { status: toStatus, at: now },
      },
    },
    { new: true }
  );

  if (!updatedOrder) {
    fail(409, 'Order state changed concurrently; please retry');
  }

  if (toStatus === 'PAID' || (fromStatus === 'PENDING_PAYMENT' && toStatus === 'PROCESSING')) {
    if (updatedOrder.reservation) {
      const resDoc = await StockReservation.findById(updatedOrder.reservation);
      if (resDoc && resDoc.status === 'ACTIVE') {
        await consumeReservation(updatedOrder.reservation, updatedOrder._id);
      }
    }
  } else if (toStatus === 'CANCELLED' || toStatus === 'EXPIRED') {
    let releasedViaReservation = false;
    if (updatedOrder.reservation) {
      const resDoc = await StockReservation.findById(updatedOrder.reservation);
      if (resDoc && resDoc.status === 'ACTIVE') {
        await releaseReservation(updatedOrder.reservation);
        releasedViaReservation = true;
      }
    }
    if (!releasedViaReservation && fromStatus !== 'PENDING_PAYMENT') {
      await restoreConsumedStock(updatedOrder);
    }
  } else if (toStatus === 'REFUNDED') {
    await restoreConsumedStock(updatedOrder);
  }

  logAudit({
    user: userId ?? updatedOrder.user,
    action: 'ORDER_STATUS_TRANSITION',
    resource: 'Order',
    resourceId: updatedOrder._id,
    before: { status: fromStatus, paymentStatus: order.paymentStatus },
    after: { status: toStatus, paymentStatus: updatedOrder.paymentStatus },
    meta: { reason, source },
    req,
  });

  const isCreatedEvent = fromStatus === null || (fromStatus === 'PENDING_PAYMENT' && (toStatus === 'PROCESSING' || toStatus === 'PAID'));
  emitStoreEvent({
    type: isCreatedEvent ? 'order.created' : 'order.status_changed',
    severity: toStatus === 'CANCELLED' || toStatus === 'REFUNDED' ? 'warning' : toStatus === 'PAID' || toStatus === 'DELIVERED' ? 'success' : 'info',
    title: isCreatedEvent
      ? `Order #${String(updatedOrder._id).slice(-6).toUpperCase()} confirmed`
      : `Order #${String(updatedOrder._id).slice(-6).toUpperCase()} → ${toStatus}`,
    message: `${fromStatus || 'NEW'} -> ${toStatus} (₹${Math.round(updatedOrder.total || 0)})`,
    resource: 'Order',
    resourceId: updatedOrder._id,
    meta: { from: fromStatus, to: toStatus, total: updatedOrder.total, paymentMethod: updatedOrder.paymentMethod },
  });

  if (isCreatedEvent && updatedOrder.coupon) {
    emitStoreEvent({
      type: 'coupon.used',
      severity: 'info',
      title: `Coupon ${updatedOrder.coupon} redeemed`,
      message: `Applied on order #${String(updatedOrder._id).slice(-6).toUpperCase()} (₹${Math.round(updatedOrder.discount || 0)} off)`,
      resource: 'Coupon',
      resourceId: updatedOrder.coupon,
      meta: { code: updatedOrder.coupon, discount: updatedOrder.discount, orderId: updatedOrder._id },
    });
  }

  // Check remaining available stock for order items non-blockingly
  if (Array.isArray(updatedOrder.items) && updatedOrder.items.length > 0) {
    const prodIds = updatedOrder.items.map((i) => i.product).filter(Boolean);
    Product.find({ _id: { $in: prodIds } })
      .select('name stock reservedStock')
      .lean()
      .then((prods) => {
        for (const p of prods) {
          const available = Math.max(0, Number(p.stock || 0) - Number(p.reservedStock || 0));
          if (available <= 5) {
            emitStoreEvent({
              type: 'stock.low',
              severity: available === 0 ? 'critical' : 'warning',
              title: available === 0 ? `Out of stock: ${p.name}` : `Low stock: ${p.name}`,
              message: `${available} available (${p.stock} total, ${p.reservedStock || 0} reserved)`,
              resource: 'Product',
              resourceId: p._id,
              meta: { availableStock: available, stock: p.stock, reservedStock: p.reservedStock || 0 },
            });
          }
        }
      })
      .catch(() => {});
  }

  return updatedOrder;
}
