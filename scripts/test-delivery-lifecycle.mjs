import 'dotenv/config';
import assert from 'node:assert/strict';
import express from 'express';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import User from '../src/database/models/User.js';
import Delivery from '../src/database/models/DeliveryRequest.js';
import router from '../src/api/routes/deliveryRoutes.js';

const users = [];
const deliveries = [];
let server;
try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  for (let i = 0; i < 3; i++) {
    users.push(await User.create({ username: `lifecycle-test-${Date.now()}-${i}`, email: `lifecycle-${Date.now()}-${i}@example.com`, isGoogleUser: true, verificationStatus: i < 2 ? 'Approved' : 'Not Submitted' }));
  }
  const app = express();
  app.use(express.json());
  app.use('/api/deliveries', router);
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/deliveries`;
  async function request(user, path, method = 'GET', body) {
    const response = await fetch(base + path, { method, headers: { Authorization: `Bearer ${jwt.sign({ id: user.id }, process.env.JWT_SECRET)}`, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    return { status: response.status, data: await response.json() };
  }
  async function create() {
    const result = await request(users[0], '', 'POST', { title: 'Lifecycle test parcel', description: 'Temporary integration test', pickupLocation: 'Test pickup', pickupCoordinates: [77.2, 28.6], dropoffLocation: 'Test dropoff', dropoffCoordinates: [77.3, 28.7], price: 30, pickupTime: new Date(Date.now() + 3600000).toISOString() });
    assert.equal(result.status, 201, JSON.stringify(result.data));
    deliveries.push(result.data.delivery._id);
    return result.data.delivery._id;
  }
  const id = await create();
  const storedRoute = await Delivery.findById(id);
  assert.deepEqual(storedRoute.pickupLocation.coordinates, [77.2, 28.6]);
  assert.deepEqual(storedRoute.dropoffLocation.coordinates, [77.3, 28.7]);
  const own = await request(users[0], '/open');
  assert.equal(own.data.deliveries.find(d => d._id === id).isOwn, true);
  assert.equal((await request(users[0], `/${id}/accept`, 'PATCH')).status, 409);
  const partner = await request(users[1], '/open');
  assert.equal(partner.data.canAccept, true);
  assert.equal(partner.data.deliveries.find(d => d._id === id).pickupLocation.address, 'Test pickup');
  assert.equal((await request(users[2], `/${id}/accept`, 'PATCH')).status, 403);
  assert.equal((await request(users[1], `/${id}/accept`, 'PATCH')).status, 200);
  assert.equal((await Delivery.findById(id)).status, 'accepted');
  assert.equal((await request(users[0], '/open')).data.deliveries.some(d => d._id === id), false);
  assert.equal((await request(users[1], `/${id}/accept`, 'PATCH')).status, 409);
  assert.equal((await request(users[0], `/${id}/cancel`, 'PATCH')).status, 200);
  assert.equal((await Delivery.findById(id)).status, 'cancelled');
  assert.equal((await request(users[1], '/open')).data.deliveries.some(d => d._id === id), false);
  const second = await create();
  await request(users[1], `/${second}/accept`, 'PATCH');
  assert.equal((await request(users[1], `/${second}/cancel`, 'PATCH')).status, 200);
  assert.equal((await request(users[0], '/open')).data.deliveries.some(d => d._id === second), true);
  await request(users[1], `/${second}/accept`, 'PATCH');
  assert.equal((await request(users[1], `/${second}/pickup`, 'PATCH')).status, 200);
  assert.equal((await request(users[0], `/${second}/cancel`, 'PATCH')).status, 409);
  console.log('PASS: ownership, self-accept rejection, verified access, unverified rejection, acceptance persistence, feed removal, cancellation persistence, partner release, and cancellation blocked after pickup.');
} finally {
  if (mongoose.connection.readyState === 1) {
    await Delivery.deleteMany({ _id: { $in: deliveries } });
    await User.deleteMany({ _id: { $in: users.map(user => user._id) } });
  }
  if (server) await new Promise(resolve => server.close(resolve));
  await mongoose.disconnect();
}
