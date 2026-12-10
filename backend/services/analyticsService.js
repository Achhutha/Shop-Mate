import { Order, Product, StockReservation, User, AuditLog, Coupon, Review, Category } from '../models/index.js';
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
    activeProductsList,
    allCoupons,
    couponOrdersAgg,
    reviewsAgg,
    categoriesList,
    categorySalesAgg,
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
    Product.find({ active: true })
      .populate('category', 'name')
      .select('name price discountPrice finalPrice stock reservedStock sold category')
      .sort('-sold')
      .limit(50)
      .lean(),
    Coupon.find().sort('-used').lean(),
    Order.aggregate([
      { $match: { ...dateFilter, status: liveStatuses } },
      {
        $group: {
          _id: {
            $cond: [{ $gt: ['$discount', 0] }, 'discounted', 'fullPrice'],
          },
          orderCount: { $sum: 1 },
          totalRevenue: { $sum: '$total' },
          avgOrderValue: { $avg: '$total' },
          totalDiscount: { $sum: '$discount' },
        },
      },
    ]),
    Review.aggregate([
      {
        $group: {
          _id: '$rating',
          count: { $sum: 1 },
        },
      },
    ]),
    Category.find().select('name').lean(),
    Order.aggregate([
      { $match: { ...dateFilter, status: liveStatuses } },
      { $unwind: '$items' },
      {
        $lookup: {
          from: 'products',
          localField: 'items.product',
          foreignField: '_id',
          as: 'prod',
        },
      },
      { $unwind: { path: '$prod', preserveNullAndEmptyArrays: true } },
      {
        $group: {
          _id: '$prod.category',
          revenue: { $sum: { $multiply: ['$items.price', '$items.qty'] } },
          unitsSold: { $sum: '$items.qty' },
        },
      },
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

  // 1. demandVsStock
  const demandVsStock = activeProductsList.map((p) => {
    const stock = Number(p.stock || 0);
    const reservedStock = Number(p.reservedStock || 0);
    const availableStock = Math.max(0, stock - reservedStock);
    const sold = Number(p.sold || 0);
    const price = Number(p.price || 0);
    const finalPrice = Number(p.finalPrice || price);
    const discountPercent = price > 0 && finalPrice < price ? Math.round(((price - finalPrice) / price) * 100) : 0;

    let pressureStatus = 'BALANCED';
    if (availableStock <= 5) pressureStatus = 'CRITICAL_LOW';
    else if (sold >= 10 && availableStock <= 15) pressureStatus = 'HIGH_DEMAND';
    else if (availableStock >= 25 && sold <= 3) pressureStatus = 'OVERSTOCKED';

    return {
      productId: p._id,
      name: p.name,
      category: p.category?.name || 'Uncategorized',
      stock,
      reservedStock,
      availableStock,
      sold,
      finalPrice,
      discountPercent,
      pressureStatus,
    };
  });

  // 2. couponLift
  const discRow = couponOrdersAgg.find((r) => r._id === 'discounted') || { orderCount: 0, totalRevenue: 0, avgOrderValue: 0, totalDiscount: 0 };
  const fullRow = couponOrdersAgg.find((r) => r._id === 'fullPrice') || { orderCount: 0, totalRevenue: 0, avgOrderValue: 0, totalDiscount: 0 };
  const couponLift = {
    coupons: allCoupons.map((c) => ({
      _id: c._id,
      code: c.code,
      percent: c.percent,
      used: c.used || 0,
      usageLimit: c.usageLimit || 0,
      minOrder: c.minOrder || 0,
      active: Boolean(c.active),
    })),
    comparison: {
      discountedOrders: discRow.orderCount || 0,
      discountedRevenue: round2(discRow.totalRevenue || 0),
      discountedAOV: round2(discRow.avgOrderValue || 0),
      totalDiscountGiven: round2(discRow.totalDiscount || 0),
      fullPriceOrders: fullRow.orderCount || 0,
      fullPriceRevenue: round2(fullRow.totalRevenue || 0),
      fullPriceAOV: round2(fullRow.avgOrderValue || 0),
    },
  };

  // 3. reviewSentiment
  const starCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let totalRevCount = 0;
  let totalRevScore = 0;
  for (const r of reviewsAgg) {
    const s = Math.min(5, Math.max(1, Math.round(Number(r._id || 5))));
    starCounts[s] += r.count;
    totalRevCount += r.count;
    totalRevScore += s * r.count;
  }
  const posCount = starCounts[4] + starCounts[5];
  const neuCount = starCounts[3];
  const negCount = starCounts[1] + starCounts[2];
  const reviewSentiment = {
    totalReviews: totalRevCount,
    averageRating: totalRevCount ? round2(totalRevScore / totalRevCount) : 0,
    starCounts,
    positivePercent: totalRevCount ? round2((posCount / totalRevCount) * 100) : 0,
    neutralPercent: totalRevCount ? round2((neuCount / totalRevCount) * 100) : 0,
    negativePercent: totalRevCount ? round2((negCount / totalRevCount) * 100) : 0,
  };

  // 4. categoryPerformance
  const skuCountByCat = new Map();
  for (const p of activeProductsList) {
    const cid = String(p.category?._id || p.category || '');
    if (cid) skuCountByCat.set(cid, (skuCountByCat.get(cid) || 0) + 1);
  }
  const salesByCat = new Map(categorySalesAgg.map((s) => [String(s._id || ''), s]));
  const categoryPerformance = categoriesList.map((cat) => {
    const cid = String(cat._id);
    const sales = salesByCat.get(cid);
    return {
      categoryId: cat._id,
      name: cat.name,
      revenue: round2(sales?.revenue || 0),
      unitsSold: sales?.unitsSold || 0,
      activeSkuCount: skuCountByCat.get(cid) || 0,
    };
  }).sort((a, b) => b.revenue - a.revenue || b.activeSkuCount - a.activeSkuCount);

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
    demandVsStock,
    couponLift,
    reviewSentiment,
    categoryPerformance,
  };
}
