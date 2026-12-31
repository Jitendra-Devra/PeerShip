import express from 'express';
import { protect } from '../../middleware/authMiddleware.js';
import DeliveryRequest from '../../database/models/DeliveryRequest.js';

const router = express.Router();

const canDeliver = (user) => Boolean(
  user?.verificationStatus === 'Approved'
);

const deliveryView = (query) => query
  .populate('user', 'username profilePicture partnerDetails.averageRating')
  .populate('partner', 'username profilePicture partnerDetails.averageRating');

router.post('/', protect, async (req, res) => {
  try {
    const {
      title, description, pickupLocation, dropoffLocation,
      pickupCoordinates, dropoffCoordinates, price, urgency = 'Normal', size = 'Small', weight, pickupTime,
    } = req.body;

    if (!title?.trim() || !description?.trim() || !pickupLocation?.trim() || !dropoffLocation?.trim()) {
      return res.status(400).json({ message: 'Add an item name, description, pickup address, and drop-off address.' });
    }
    if (!Number.isFinite(Number(price)) || Number(price) <= 0) {
      return res.status(400).json({ message: 'Enter a delivery offer greater than zero.' });
    }
    if (!['Small', 'Medium', 'Large'].includes(size) || !['Normal', 'Urgent'].includes(urgency)) {
      return res.status(400).json({ message: 'Choose a valid package size and urgency.' });
    }
    const validCoordinates = (coordinates) => Array.isArray(coordinates) && coordinates.length === 2 && coordinates.every(Number.isFinite) && coordinates[0] >= -180 && coordinates[0] <= 180 && coordinates[1] >= -90 && coordinates[1] <= 90;
    if (!validCoordinates(pickupCoordinates) || !validCoordinates(dropoffCoordinates)) {
      return res.status(400).json({ message: 'Select valid pickup and drop-off points on the map.' });
    }
    const scheduledPickup = new Date(pickupTime);
    if (!pickupTime || Number.isNaN(scheduledPickup.getTime()) || scheduledPickup < new Date()) {
      return res.status(400).json({ message: 'Choose a pickup time in the future.' });
    }

    const delivery = await DeliveryRequest.create({
      user: req.user._id,
      title: title.trim(),
      description: description.trim(),
      pickupLocation: { address: pickupLocation.trim(), coordinates: pickupCoordinates },
      dropoffLocation: { address: dropoffLocation.trim(), coordinates: dropoffCoordinates },
      price: Number(price),
      urgency,
      status: 'pending',
      packageDetails: { size, weight: weight ? Number(weight) : undefined, description: description.trim() },
      scheduledTime: { pickupTime: scheduledPickup },
    });
    res.status(201).json({ message: 'Delivery request posted.', delivery });
  } catch (error) {
    console.error('Error creating delivery request:', error);
    res.status(500).json({ message: 'Could not post this delivery. Please try again.' });
  }
});

router.get('/open', protect, async (req, res) => {
  try {
    const deliveries = await deliveryView(DeliveryRequest.find({
      status: 'pending',
      partner: null,
    }).sort({ createdAt: -1 }).limit(100));
    const canAccept = canDeliver(req.user);
    const visibleDeliveries = deliveries.map((delivery) => {
      // Serialize first: Mongoose drops properties that are not schema paths.
      const record = delivery.toObject();
      record.isOwn = String(record.user?._id || record.user) === String(req.user._id);
      if (!canAccept && !record.isOwn) {
        record.pickupLocation = { address: 'Available after partner verification' };
        record.dropoffLocation = { address: 'Available after partner verification' };
        record.description = 'Verify as a delivery partner to view the parcel instructions and accept this request.';
        if (record.packageDetails) record.packageDetails.description = '';
      }
      return record;
    });
    res.set('Cache-Control', 'no-store');
    res.json({ deliveries: visibleDeliveries, canAccept });
  } catch (error) {
    console.error('Error loading open deliveries:', error);
    res.status(500).json({ message: 'Could not load open delivery requests.' });
  }
});

router.get('/mine', protect, async (req, res) => {
  try {
    const deliveries = await deliveryView(DeliveryRequest.find({
      $or: [{ user: req.user._id }, { partner: req.user._id }],
    }).sort({ createdAt: -1 }).limit(100));
    res.json(deliveries);
  } catch (error) {
    console.error('Error loading user deliveries:', error);
    res.status(500).json({ message: 'Could not load your deliveries.' });
  }
});

router.patch('/:deliveryId/accept', protect, async (req, res) => {
  if (!canDeliver(req.user)) {
    return res.status(403).json({ message: 'You need approved delivery partner verification to accept requests.' });
  }
  try {
    const delivery = await DeliveryRequest.findOneAndUpdate(
      { _id: req.params.deliveryId, status: 'pending', partner: null, user: { $ne: req.user._id } },
      { $set: { partner: req.user._id, status: 'accepted' } },
      { new: true, runValidators: true }
    );
    if (!delivery) return res.status(409).json({ message: 'This request is no longer open. Refresh the list and try another.' });
    res.json({ message: 'Delivery accepted.', delivery });
  } catch (error) {
    console.error('Error accepting delivery:', error);
    res.status(500).json({ message: 'Could not accept this delivery.' });
  }
});

router.patch('/:deliveryId/pickup', protect, async (req, res) => {
  try {
    const delivery = await DeliveryRequest.findOneAndUpdate(
      { _id: req.params.deliveryId, partner: req.user._id, status: 'accepted' },
      { $set: { status: 'in-progress', pickedUpAt: new Date() } },
      { new: true, runValidators: true }
    );
    if (!delivery) return res.status(409).json({ message: 'This delivery is not assigned to you or is no longer awaiting pickup.' });
    res.json({ message: 'Pickup confirmed. The delivery is now in progress.', delivery });
  } catch (error) {
    console.error('Error confirming pickup:', error);
    res.status(500).json({ message: 'Could not confirm pickup.' });
  }
});

router.patch('/:deliveryId/complete', protect, async (req, res) => {
  try {
    const delivery = await DeliveryRequest.findOneAndUpdate(
      { _id: req.params.deliveryId, partner: req.user._id, status: 'in-progress' },
      { $set: { status: 'completed', completedAt: new Date() } },
      { new: true, runValidators: true }
    );
    if (!delivery) return res.status(409).json({ message: 'Only the assigned partner can complete a delivery after pickup.' });
    res.json({ message: 'Delivery marked as completed.', delivery });
  } catch (error) {
    console.error('Error completing delivery:', error);
    res.status(500).json({ message: 'Could not complete this delivery.' });
  }
});

router.patch('/:deliveryId/cancel', protect, async (req, res) => {
  try {
    const reason = String(req.body?.reason || '').trim().slice(0, 300);
    const delivery = await DeliveryRequest.findById(req.params.deliveryId);
    if (!delivery) return res.status(404).json({ message: 'Delivery request not found.' });

    if (delivery.user.toString() === req.user._id.toString()) {
      if (!['pending', 'accepted'].includes(delivery.status)) {
        return res.status(409).json({ message: 'A request can only be cancelled before the partner confirms pickup.' });
      }
      const updated = await DeliveryRequest.findOneAndUpdate(
        { _id: delivery._id, user: req.user._id, status: { $in: ['pending', 'accepted'] } },
        {
          $set: { status: 'cancelled', cancelledAt: new Date(), cancelledBy: req.user._id, cancellationReason: reason },
          $push: { cancellationHistory: { actor: req.user._id, action: 'sender_cancelled', reason } },
        },
        { new: true, runValidators: true }
      );
      if (!updated) return res.status(409).json({ message: 'This delivery changed state. Refresh and try again.' });
      return res.json({ message: 'Delivery request cancelled.', delivery: updated });
    }

    if (delivery.partner?.toString() === req.user._id.toString()) {
      if (delivery.status !== 'accepted') {
        return res.status(409).json({ message: 'A partner can release a delivery only before confirming pickup.' });
      }
      const updated = await DeliveryRequest.findOneAndUpdate(
        { _id: delivery._id, partner: req.user._id, status: 'accepted' },
        {
          $set: { status: 'pending', partner: null },
          $push: { cancellationHistory: { actor: req.user._id, action: 'partner_released', reason } },
        },
        { new: true, runValidators: true }
      );
      if (!updated) return res.status(409).json({ message: 'This delivery changed state. Refresh and try again.' });
      return res.json({ message: 'You released the request. It is available to other verified partners.', delivery: updated });
    }

    return res.status(403).json({ message: 'You are not part of this delivery request.' });
  } catch (error) {
    console.error('Error cancelling delivery:', error);
    res.status(500).json({ message: 'Could not update this delivery request.' });
  }
});

export default router;
