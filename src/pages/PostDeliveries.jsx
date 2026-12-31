import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { ArrowRight, MapPin, PackageCheck, ShieldCheck } from 'lucide-react';
import Navbar from '../components/Navbar';
import LocationMapPicker from '../components/delivery/LocationMapPicker';

const inputClass = 'mt-1 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-100';

const PostDeliveries = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '', description: '', size: 'Small', weight: '', urgency: 'Normal',
    pickupLocation: null, dropoffLocation: null, pickupTime: '', price: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));
  const minDateTime = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError('');
    if (!form.pickupLocation?.coordinates || !form.dropoffLocation?.coordinates) {
      setError('Choose both pickup and drop-off points on the map.');
      return;
    }
    setSubmitting(true);
    try {
      await axios.post('/api/deliveries', {
        ...form,
        pickupLocation: form.pickupLocation?.address,
        pickupCoordinates: form.pickupLocation?.coordinates,
        dropoffLocation: form.dropoffLocation?.address,
        dropoffCoordinates: form.dropoffLocation?.coordinates,
        weight: form.weight ? Number(form.weight) : undefined,
        price: Number(form.price),
      });
      navigate('/my-deliveries', { state: { notice: 'Your request is posted. Verified partners can now view and accept it.' } });
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not post your request. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return <div className="min-h-screen bg-slate-50"><Navbar /><main className="mx-auto max-w-4xl px-4 pb-16 pt-24 sm:px-6">
    <div className="mb-7"><p className="text-sm font-semibold text-blue-700">PeerShip request</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Post a delivery</h1><p className="mt-2 text-sm text-slate-600">Share the route and offer. A verified PeerShip member can accept it and deliver your parcel.</p></div>
    <form onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
      <section><div className="mb-4 flex items-center gap-2"><PackageCheck size={19} className="text-blue-600"/><h2 className="font-semibold text-slate-900">Parcel details</h2></div><div className="grid gap-4 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700 sm:col-span-2">What are you sending?<input className={inputClass} name="title" value={form.title} onChange={update} placeholder="For example, a document envelope" maxLength="100" required /></label>
        <label className="text-sm font-medium text-slate-700 sm:col-span-2">Parcel description and handling notes<textarea className={inputClass} name="description" value={form.description} onChange={update} placeholder="Describe the item and any safe handling instructions" rows="3" maxLength="1000" required /></label>
        <label className="text-sm font-medium text-slate-700">Package size<select className={inputClass} name="size" value={form.size} onChange={update}><option>Small</option><option>Medium</option><option>Large</option></select></label>
        <label className="text-sm font-medium text-slate-700">Approx. weight (kg)<input className={inputClass} type="number" name="weight" value={form.weight} onChange={update} min="0.1" max="100" step="0.1" placeholder="Optional" /></label>
      </div></section>

      <section className="border-t border-slate-100 pt-6"><div className="mb-4 flex items-center gap-2"><MapPin size={19} className="text-blue-600"/><h2 className="font-semibold text-slate-900">Route and timing</h2></div><div className="grid gap-4 sm:grid-cols-2">
        <div className="text-sm font-medium text-slate-700">Pickup location<LocationMapPicker label="Pickup location" value={form.pickupLocation} onChange={(pickupLocation) => setForm((current) => ({ ...current, pickupLocation }))}/></div>
        <div className="text-sm font-medium text-slate-700">Drop-off location<LocationMapPicker label="Drop-off location" value={form.dropoffLocation} onChange={(dropoffLocation) => setForm((current) => ({ ...current, dropoffLocation }))}/></div>
        <label className="text-sm font-medium text-slate-700">Preferred pickup time<input className={inputClass} type="datetime-local" name="pickupTime" value={form.pickupTime} onChange={update} min={minDateTime} required /></label>
        <label className="text-sm font-medium text-slate-700">Urgency<select className={inputClass} name="urgency" value={form.urgency} onChange={update}><option value="Normal">Flexible</option><option value="Urgent">Urgent</option></select></label>
      </div><p className="mt-3 text-xs leading-5 text-slate-500">Pin each entrance or handoff point on the map. Verified partners see these exact points after verification. Don’t include private access codes or payment details.</p></section>

      <section className="border-t border-slate-100 pt-6"><div className="mb-4 flex items-center gap-2"><ShieldCheck size={19} className="text-blue-600"/><h2 className="font-semibold text-slate-900">Your delivery offer</h2></div><label className="block text-sm font-medium text-slate-700">Amount offered (₹)<input className={inputClass} type="number" name="price" value={form.price} onChange={update} min="1" max="1000000" step="1" placeholder="Enter the amount you’ll pay the partner" required /></label><p className="mt-2 text-xs text-slate-500">The offer is visible to partners before they accept. Payments and in-app payouts are not connected yet.</p></section>

      {error && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      <div className="flex flex-col-reverse gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end"><button type="button" onClick={() => navigate(-1)} className="rounded-xl border border-slate-200 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Go back</button><button type="submit" disabled={submitting} className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60">{submitting ? 'Posting request…' : 'Post delivery request'}{!submitting && <ArrowRight size={16}/>}</button></div>
    </form>
  </main></div>;
};

export default PostDeliveries;
