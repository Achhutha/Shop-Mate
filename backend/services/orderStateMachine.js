import mongoose from 'mongoose';
import { Order, Product, Coupon, StockReservation, ORDER_STATUSES } from '../models/index.js';
import { fail } from '../utils/index.js';
import { consumeReservation, releaseReservation } from './reservationService.js';
import { logAudit } from './auditService.js';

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

  return updatedOrder;
}
