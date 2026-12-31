import 'dotenv/config';
import mongoose from 'mongoose';
import User from '../src/database/models/User.js';

try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  const approved = await User.updateMany(
    { verificationStatus: 'Approved', $or: [{ isDeliveryPartner: { $ne: true } }, { 'partnerDetails.approved': { $ne: true } }] },
    { $set: { isDeliveryPartner: true, 'partnerDetails.approved': true } }
  );
  const unapproved = await User.updateMany(
    { verificationStatus: { $ne: 'Approved' }, $or: [{ isDeliveryPartner: true }, { 'partnerDetails.approved': true }] },
    { $set: { isDeliveryPartner: false, 'partnerDetails.approved': false } }
  );
  console.log(`Synchronized partner flags: ${approved.modifiedCount} approved accounts, ${unapproved.modifiedCount} unapproved accounts.`);
} finally {
  await mongoose.disconnect();
}
