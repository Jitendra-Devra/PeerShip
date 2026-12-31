import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import axios from 'axios';
import { ArrowRight, Check, Clock3, MapPin, Package, RefreshCw, X } from 'lucide-react';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import { useAuth } from '../context/authContext';
import DeliveryRouteMap from '../components/delivery/DeliveryRouteMap';

const statusStyles = {
  pending: 'bg-amber-50 text-amber-800', accepted: 'bg-blue-50 text-blue-800',
  'in-progress': 'bg-violet-50 text-violet-800', completed: 'bg-emerald-50 text-emerald-800',
  cancelled: 'bg-slate-100 text-slate-600',
};

const MyDeliveries = () => {
  const { user } = useAuth();
  const location = useLocation();
  const [deliveries, setDeliveries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(location.state?.notice || '');
  const currentUserId = String(user?._id || user?.id || '');

  const load = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await axios.get('/api/deliveries/mine', { timeout: 12000 });
      setDeliveries(response.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load your delivery requests.');
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const updateDelivery = async (delivery, action, confirmText) => {
    if (!window.confirm(confirmText)) return;
    setWorkingId(delivery._id); setError(''); setNotice('');
    try {
      const response = await axios.patch(`/api/deliveries/${delivery._id}/${action}`);
      setNotice(response.data.message);
      await load();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update this delivery.');
    } finally { setWorkingId(''); }
  };

  return <div className="min-h-screen bg-slate-50"><Navbar/><main className="mx-auto max-w-5xl px-4 pb-16 pt-24 sm:px-6">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-blue-700">Requests and assignments</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">My deliveries</h1><p className="mt-2 text-sm text-slate-600">Manage requests you posted and deliveries you accepted.</p></div><div className="flex gap-2"><button onClick={load} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw size={16}/>Refresh</button><Link to="/post" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Post a delivery<ArrowRight size={15}/></Link></div></div>
    {notice && <div className="mt-5 flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{notice}</span><button onClick={() => setNotice('')} aria-label="Dismiss" className="shrink-0"><X size={16}/></button></div>}
    {error && <div role="alert" className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
    {loading ? <div className="py-20"><LoadingSpinner/></div> : deliveries.length === 0 ? <div className="mt-7 rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><Package size={22}/></span><h2 className="mt-4 font-semibold text-slate-900">Nothing here yet</h2><p className="mt-2 text-sm text-slate-500">Your posted requests and accepted deliveries will show up here.</p><Link to="/post" className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700">Post your first delivery</Link></div> : <div className="mt-6 space-y-4">{deliveries.map((delivery) => {
      const senderId = String(delivery.user?._id || delivery.user || '');
      const partnerId = String(delivery.partner?._id || delivery.partner || '');
      const isSender = senderId === currentUserId;
      const isAssignedPartner = partnerId === currentUserId;
      const isWorking = workingId === delivery._id;
      return <article key={delivery._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-semibold text-slate-900">{delivery.title}</h2><span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyles[delivery.status] || statusStyles.pending}`}>{delivery.status.replace('-', ' ')}</span></div><p className="mt-1 text-xs text-slate-500">{isSender ? 'You posted this request' : 'You accepted this request'} · {new Date(delivery.createdAt).toLocaleString()}</p></div><p className="text-xl font-bold text-emerald-700">₹{Number(delivery.price).toLocaleString('en-IN')}</p></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-2"><div className="rounded-xl bg-slate-50 p-3"><p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400"><MapPin size={13}/>Pickup</p><p className="mt-1 text-sm text-slate-700">{delivery.pickupLocation?.address}</p></div><div className="rounded-xl bg-slate-50 p-3"><p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400"><MapPin size={13}/>Drop-off</p><p className="mt-1 text-sm text-slate-700">{delivery.dropoffLocation?.address}</p></div></div>
      {delivery.pickupLocation?.coordinates && delivery.dropoffLocation?.coordinates && <DeliveryRouteMap pickup={delivery.pickupLocation.coordinates} dropoff={delivery.dropoffLocation.coordinates}/>}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-500"><span>{delivery.packageDetails?.size || 'Parcel'} · {delivery.urgency || 'Normal'}</span>{delivery.scheduledTime?.pickupTime && <span className="inline-flex items-center gap-1"><Clock3 size={13}/>{new Date(delivery.scheduledTime.pickupTime).toLocaleString()}</span>}{delivery.partner?.username && isSender && <span>Partner: {delivery.partner.username}</span>}</div>
        <div className="flex flex-wrap gap-2">{isSender && ['pending', 'accepted'].includes(delivery.status) && <button disabled={isWorking} onClick={() => updateDelivery(delivery, 'cancel', 'Cancel this request? It will no longer be available to partners.')} className="rounded-xl border border-rose-200 px-4 py-2.5 text-sm font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60">Cancel request</button>}
          {isAssignedPartner && delivery.status === 'accepted' && <><button disabled={isWorking} onClick={() => updateDelivery(delivery, 'cancel', 'Release this delivery before pickup? It will return to the open partner feed.')} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">Release request</button><button disabled={isWorking} onClick={() => updateDelivery(delivery, 'pickup', 'Confirm that you have picked up this parcel? The sender will no longer be able to cancel it from the app.')} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{isWorking ? 'Updating…' : 'Confirm pickup'}<Check size={15}/></button></>}
          {isAssignedPartner && delivery.status === 'in-progress' && <button disabled={isWorking} onClick={() => updateDelivery(delivery, 'complete', 'Confirm this parcel has been delivered?')} className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60">{isWorking ? 'Updating…' : 'Mark delivered'}<Check size={15}/></button>}
        </div>
      </div></article>;
    })}</div>}
  </main></div>;
};

export default MyDeliveries;
