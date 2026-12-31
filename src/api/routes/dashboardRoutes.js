import express from 'express';
import { protect } from '../../middleware/authMiddleware.js';
import DeliveryRequest from '../../database/models/DeliveryRequest.js';
import Transaction from '../../database/models/Transaction.js';
import Review from '../../database/models/Review.js';

const router = express.Router();

const monthlyTotals = (items, dateKey, valueForItem) => {
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date();
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    return { key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, label: date.toLocaleString('en', { month: 'short' }), value: 0 };
  });
  const byMonth = new Map(months.map((month) => [month.key, month]));
  items.forEach((item) => {
    const date = item[dateKey];
    if (!date) return;
    const key = new Date(date).toISOString().slice(0, 7);
    if (byMonth.has(key)) byMonth.get(key).value += valueForItem(item);
  });
  return months;
};

const monthlyAverages = (items, dateKey, valueForItem) => {
  const months = monthlyTotals([], dateKey, valueForItem);
  const aggregates = new Map(months.map((month) => [month.key, { total: 0, count: 0 }]));
  items.forEach((item) => {
    if (!item[dateKey]) return;
    const aggregate = aggregates.get(new Date(item[dateKey]).toISOString().slice(0, 7));
    if (aggregate) {
      aggregate.total += valueForItem(item);
      aggregate.count += 1;
    }
  });
  return months.map((month) => ({ ...month, value: aggregates.get(month.key).count ? Number((aggregates.get(month.key).total / aggregates.get(month.key).count).toFixed(1)) : 0 }));
};

router.get('/user/:userId', protect, async (req, res) => {
  try {
    if (req.user._id.toString() !== req.params.userId) return res.status(403).json({ message: 'Unauthorized' });
    const userId = req.user._id;
    const [totalDeliveries, deliveries] = await Promise.all([
      DeliveryRequest.countDocuments({ user: userId }),
      DeliveryRequest.find({ user: userId }).sort({ createdAt: -1 }).limit(100),
    ]);
    const transactions = await Transaction.find({ user: userId, type: 'payment', status: 'completed' });
    const reviews = await Review.find({ reviewer: userId });
    const recentDeliveries = deliveries.slice(0, 5).map((delivery) => ({
      _id: delivery._id, title: delivery.title, status: delivery.status,
      price: delivery.price, createdAt: delivery.createdAt,
    }));
    res.json({
      totalDeliveries,
      completedDeliveries: deliveries.filter((delivery) => delivery.status === 'completed').length,
      pendingDeliveries: deliveries.filter((delivery) => ['pending', 'accepted', 'in-progress'].includes(delivery.status)).length,
      totalSpent: transactions.reduce((total, transaction) => total + transaction.amount, 0),
      averageRating: reviews.length ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length : 0,
      recentDeliveries,
      deliveryHistory: monthlyTotals(deliveries, 'createdAt', () => 1),
      spendingHistory: monthlyTotals(transactions, 'createdAt', (transaction) => transaction.amount),
    });
  } catch (error) {
    console.error('Error fetching user dashboard:', error);
    res.status(500).json({ message: 'Could not load dashboard data' });
  }
});

router.get('/partner/:userId', protect, async (req, res) => {
  try {
    if (req.user._id.toString() !== req.params.userId) return res.status(403).json({ message: 'Unauthorized' });
    const partnerId = req.user._id;
    const [totalDeliveries, deliveries] = await Promise.all([
      DeliveryRequest.countDocuments({ partner: partnerId, status: 'completed' }),
      DeliveryRequest.find({ partner: partnerId, status: 'completed' }).sort({ completedAt: -1 }).limit(100).populate('user', 'username'),
    ]);
    const transactions = await Transaction.find({ partner: partnerId, type: 'earning', status: 'completed' });
    const reviews = await Review.find({ receiver: partnerId });
    const recentDeliveries = deliveries.slice(0, 5).map((delivery) => ({
      _id: delivery._id, title: delivery.title, userName: delivery.user?.username || 'Customer',
      earnings: delivery.price * 0.8, deliveryTime: delivery.actualDeliveryTime || 0, completedAt: delivery.completedAt,
    }));
    res.json({
      totalDeliveries,
      totalEarnings: transactions.length ? transactions.reduce((total, transaction) => total + transaction.amount, 0) : deliveries.reduce((total, delivery) => total + delivery.price * 0.8, 0),
      averageRating: reviews.length ? reviews.reduce((total, review) => total + review.rating, 0) / reviews.length : req.user.partnerDetails?.averageRating || 0,
      averageDeliveryTime: deliveries.length ? Math.round(deliveries.reduce((total, delivery) => total + (delivery.actualDeliveryTime || 0), 0) / deliveries.length) : 0,
      recentDeliveries,
      deliveryHistory: monthlyTotals(deliveries, 'completedAt', () => 1),
      earningsHistory: monthlyTotals(transactions, 'createdAt', (transaction) => transaction.amount),
      ratingHistory: monthlyAverages(reviews, 'createdAt', (review) => review.rating),
    });
  } catch (error) {
    console.error('Error fetching partner dashboard:', error);
    res.status(500).json({ message: 'Could not load dashboard data' });
  }
});

export default router;
