import { Order, Product, StockReservation, User, AuditLog } from '../models/index.js';
import { round2 } from '../utils/index.js';

function resolveDateRange({ range = 'month', from, to } = {}) {
  const now = new Date();
  const endDate = to && !Number.isNaN(new Date(to).getTime()) ? new Date(to) : now;
  let startDate;

  if (from && !Number.isNaN(new Date(from).getTime())) {
    startDate = new Date(from);
  } else if (range === 'day') {
    startDate = new Date(endDate.getTime() - 24 * 60 * 60 * 1000);
  } else if (range === 'week') {
    startDate = new Date(endDate.getTime() - 7 * 24 * 60 * 60 * 1000);
  } else {
    startDate = new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000);
  }

  return { range, startDate, endDate };
}

export async function getAdminAnalytics({
  range = 'month',
  from,
  to,
  lowStockThreshold = 5,
} = {}) {
  const { startDate, endDate } = resolveDateRange({ range, from, to });
  const threshold = Math.max(0, Number(lowStockThreshold) || 5);
  const dateFilter = { createdAt: { $gte: startDate, $lte: endDate } };
  const liveStatuses = { $nin: ['CANCELLED', 'EXPIRED', 'REFUNDED'] };
  const dateFormat = range === 'day' ? '%Y-%m-%d %H:00' : '%Y-%m-%d';

  const [
    salesSummaryAgg,
    statusBreakdownAgg,
    salesTrendAgg,
    topByQtyAgg,
    topByRevenueAgg,
    lowStockProducts,
    reservationAgg,
    totalUsers,
    verifiedUsers,
    blockedUsers,
    activeBuyerIds,
    auditActivityAgg,
  ] = await Promise.all([
    Order.aggregate([
      { $match: { ...dateFilter, status: liveStatuses } },
      {
        $group: {
          _id: null,
          totalRevenue: { $sum: '$total' },
          orderCount: { $sum: 1 },
          averageOrderValue: { $avg: '$total' },
        },
      },
    ]),
    Order.aggregate([
      { $match: dateFilter },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          revenue: { $sum: '$total' },
        },
      },
      { $sort: { count: -1 } },
    ]),
    Order.aggregate([
      { $match: { ...dateFilter, status: liveStatuses } },
      {
        $group: {
          _id: { $dateToString: { format: dateFormat, date: '$createdAt' } },
          revenue: { $sum: '$total' },
          orders: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    Order.aggregate([
      { $match: { ...dateFilter, status: liveStatuses } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          quantitySold: { $sum: '$items.qty' },
          revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } },
        },
      },
      { $sort: { quantitySold: -1 } },
      { $limit: 10 },
    ]),
    Order.aggregate([
      { $match: { ...dateFilter, status: liveStatuses } },
      { $unwind: '$items' },
      {
        $group: {
          _id: '$items.product',
          name: { $first: '$items.name' },
          quantitySold: { $sum: '$items.qty' },
          revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } },
        },
      },
      { $sort: { revenue: -1 } },
      { $limit: 10 },
    ]),
    Product.find({ active: true, stock: { $lte: threshold } })
      .select('name slug stock reservedStock finalPrice')
      .sort({ stock: 1 })
      .limit(20)
      .lean(),
    StockReservation.aggregate([
      { $match: dateFilter },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    User.countDocuments({ role: 'user' }),
    User.countDocuments({ role: 'user', isVerified: true }),
    User.countDocuments({ role: 'user', isBlocked: true }),
    Order.distinct('user', { ...dateFilter, status: liveStatuses }),
    AuditLog.aggregate([
      { $match: { timestamp: { $gte: startDate, $lte: endDate } } },
      { $group: { _id: '$action', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 15 },
    ]),
  ]);

  const salesSummary = salesSummaryAgg[0] || { totalRevenue: 0, orderCount: 0, averageOrderValue: 0 };
  const statusBreakdown = {};
  let totalOrdersInRange = 0;
  for (const row of statusBreakdownAgg) {
    statusBreakdown[row._id] = { count: row.count, revenue: round2(row.revenue) };
    totalOrdersInRange += row.count;
  }

  const resCounts = { ACTIVE: 0, CONSUMED: 0, RELEASED: 0, EXPIRED: 0 };
  for (const row of reservationAgg) {
    if (row._id in resCounts) resCounts[row._id] = row.count;
  }
  const totalReservations = resCounts.ACTIVE + resCounts.CONSUMED + resCounts.RELEASED + resCounts.EXPIRED;
  const finalizedReservations = resCounts.CONSUMED + resCounts.RELEASED + resCounts.EXPIRED;
  const conversionRate = finalizedReservations ? round2((resCounts.CONSUMED / finalizedReservations) * 100) : 0;
  const expirationRate = finalizedReservations ? round2((resCounts.EXPIRED / finalizedReservations) * 100) : 0;
  const abandonmentRate = finalizedReservations
    ? round2(((resCounts.RELEASED + resCounts.EXPIRED) / finalizedReservations) * 100)
    : 0;

  return {
    range: {
      preset: range,
      from: startDate.toISOString(),
      to: endDate.toISOString(),
    },
    sales: {
      totalRevenue: round2(salesSummary.totalRevenue || 0),
      averageOrderValue: round2(salesSummary.averageOrderValue || 0),
      liveOrderCount: salesSummary.orderCount || 0,
      totalOrderCount: totalOrdersInRange,
      statusBreakdown,
      trend: salesTrendAgg.map((t) => ({
        period: t._id,
        revenue: round2(t.revenue),
        orders: t.orders,
      })),
    },
    products: {
      topSellingByQuantity: topByQtyAgg.map((p) => ({
        productId: p._id,
        name: p.name,
        quantitySold: p.quantitySold,
        revenue: round2(p.revenue),
      })),
      topSellingByRevenue: topByRevenueAgg.map((p) => ({
        productId: p._id,
        name: p.name,
        quantitySold: p.quantitySold,
        revenue: round2(p.revenue),
      })),
      lowStockThreshold: threshold,
      lowStockAlerts: lowStockProducts,
    },
    reservations: {
      total: totalReservations,
      counts: resCounts,
      conversionRatePercent: conversionRate,
      expirationRatePercent: expirationRate,
      abandonmentRatePercent: abandonmentRate,
    },
    users: {
      totalRegistered: totalUsers,
      verified: verifiedUsers,
      blocked: blockedUsers,
      activeBuyersInRange: activeBuyerIds.length,
    },
    activity: {
      auditSummary: auditActivityAgg.map((a) => ({ action: a._id, count: a.count })),
    },
  };
}
