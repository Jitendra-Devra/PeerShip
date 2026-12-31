import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { ArrowDownUp, ArrowRight, Clock3, MapPin, Package, RefreshCw, ShieldCheck } from 'lucide-react';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/ui/LoadingSpinner';
import DeliveryRouteMap from '../components/delivery/DeliveryRouteMap';

const routeDistance = (from, to) => {
  if (!Array.isArray(from) || !Array.isArray(to)) return null;
  const [lon1, lat1] = from.map(Number); const [lon2, lat2] = to.map(Number);
  const radians = (degrees) => degrees * Math.PI / 180;
  const deltaLat = radians(lat2 - lat1); const deltaLon = radians(lon2 - lon1);
  const a = Math.sin(deltaLat / 2) ** 2 + Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(deltaLon / 2) ** 2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const ExploreDeliveries = () => {
  const [deliveries, setDeliveries] = useState([]);
  const [canAccept, setCanAccept] = useState(false);
  const [loading, setLoading] = useState(true);
  const [acceptingId, setAcceptingId] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [size, setSize] = useState('Any size');
  const [sort, setSort] = useState('newest');

  const loadDeliveries = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const response = await axios.get('/api/deliveries/open', { timeout: 12000 });
      setDeliveries(response.data.deliveries);
      setCanAccept(response.data.canAccept);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load open requests. Please try again.');
      setDeliveries([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDeliveries();
    const refresh = () => { if (!document.hidden) loadDeliveries(); };
    const timer = setInterval(refresh, 10000);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, [loadDeliveries]);

  const visibleDeliveries = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return [...deliveries]
      .filter((delivery) => size === 'Any size' || delivery.packageDetails?.size === size)
      .filter((delivery) => !normalizedSearch || `${delivery.title} ${delivery.pickupLocation?.address} ${delivery.dropoffLocation?.address}`.toLowerCase().includes(normalizedSearch))
      .sort((left, right) => sort === 'highest' ? right.price - left.price : new Date(right.createdAt) - new Date(left.createdAt));
  }, [deliveries, search, size, sort]);

  const accept = async (deliveryId) => {
    setAcceptingId(deliveryId);
    setError('');
    try {
      await axios.patch(`/api/deliveries/${deliveryId}/accept`);
      setDeliveries((current) => current.filter((delivery) => delivery._id !== deliveryId));
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'This request may have just been accepted. Refresh the list.');
      if (requestError.response?.status === 409) loadDeliveries();
    } finally {
      setAcceptingId('');
    }
  };

  return <div className="min-h-screen bg-slate-50"><Navbar /><main className="mx-auto max-w-7xl px-4 pb-16 pt-24 sm:px-6 lg:px-8">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-semibold text-blue-700">Earn by helping nearby</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Open delivery requests</h1><p className="mt-2 text-sm text-slate-600">Browse requests and accept one that fits your route and schedule.</p></div><button onClick={loadDeliveries} disabled={loading} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"><RefreshCw size={16} className={loading ? 'animate-spin' : ''}/> Refresh</button></div>

    <div className="mt-7 grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_180px_190px]">
      <label className="sr-only" htmlFor="delivery-search">Search title or route</label><input id="delivery-search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search parcel or pickup/drop-off area" className="rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"/>
      <label className="sr-only" htmlFor="delivery-size">Package size</label><select id="delivery-size" value={size} onChange={(event) => setSize(event.target.value)} className="rounded-xl border border-slate-200 px-3 py-3 text-sm text-slate-700 outline-none focus:border-blue-500"><option>Any size</option><option>Small</option><option>Medium</option><option>Large</option></select>
      <label className="sr-only" htmlFor="delivery-sort">Sort requests</label><div className="relative"><ArrowDownUp size={15} className="pointer-events-none absolute left-3 top-3.5 text-slate-400"/><select id="delivery-sort" value={sort} onChange={(event) => setSort(event.target.value)} className="w-full rounded-xl border border-slate-200 py-3 pl-9 pr-3 text-sm text-slate-700 outline-none focus:border-blue-500"><option value="newest">Recently posted</option><option value="highest">Highest offer</option></select></div>
    </div>

    {!loading && !canAccept && !error && <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"><span>You can browse open requests. Other senders’ addresses and parcel instructions are hidden until partner verification is approved.</span><Link to="/profile/settings/verify" className="font-semibold underline">Check partner verification</Link></div>}
    {error && <div role="alert" className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{error}</div>}
    {loading ? <div className="py-20"><LoadingSpinner/></div> : visibleDeliveries.length === 0 ? <div className="mt-6 rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><Package size={22}/></span><h2 className="mt-4 text-lg font-semibold text-slate-900">{deliveries.length ? 'No requests match those filters' : 'No open requests right now'}</h2><p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{deliveries.length ? 'Try a different search or package size.' : 'New requests posted by senders will show here. Check again soon.'}</p>{deliveries.length > 0 && <button onClick={() => { setSearch(''); setSize('Any size'); }} className="mt-4 text-sm font-semibold text-blue-700">Clear filters</button>}</div> : <div className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{visibleDeliveries.map((delivery) => <article key={delivery._id} className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><p className="truncate text-lg font-semibold text-slate-900">{delivery.title}</p>{delivery.isOwn && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">Your request</span>}</div><p className="mt-1 text-xs text-slate-500">Posted {new Date(delivery.createdAt).toLocaleDateString()}</p></div><span className="shrink-0 rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{delivery.packageDetails?.size || 'Parcel'}</span></div>
      <div className="my-5 space-y-3"><div className="flex gap-3"><MapPin size={17} className="mt-0.5 shrink-0 text-emerald-600"/><div><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Pickup</p><p className="text-sm text-slate-700">{delivery.pickupLocation?.address}</p></div></div><div className="ml-2 h-3 border-l border-dashed border-slate-300"/><div className="flex gap-3"><MapPin size={17} className="mt-0.5 shrink-0 text-rose-500"/><div><p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">Drop-off</p><p className="text-sm text-slate-700">{delivery.dropoffLocation?.address}</p></div></div></div>
      {delivery.pickupLocation?.coordinates && delivery.dropoffLocation?.coordinates && <><DeliveryRouteMap pickup={delivery.pickupLocation.coordinates} dropoff={delivery.dropoffLocation.coordinates}/><p className="mt-2 text-xs text-slate-500">{routeDistance(delivery.pickupLocation.coordinates, delivery.dropoffLocation.coordinates).toFixed(1)} km straight line · <a target="_blank" rel="noreferrer" className="font-semibold text-blue-700 hover:underline" href={`https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${delivery.pickupLocation.coordinates[1]}%2C${delivery.pickupLocation.coordinates[0]}%3B${delivery.dropoffLocation.coordinates[1]}%2C${delivery.dropoffLocation.coordinates[0]}`}>Open route</a></p></>}
      <p className="line-clamp-3 text-sm leading-6 text-slate-600">{delivery.description}</p>
      <div className="mt-4 flex flex-wrap gap-2 text-xs"><span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-slate-600"><Clock3 size={13}/>{delivery.scheduledTime?.pickupTime ? new Date(delivery.scheduledTime.pickupTime).toLocaleString() : 'Time flexible'}</span><span className={`rounded-lg px-2.5 py-1.5 ${delivery.urgency === 'Urgent' ? 'bg-rose-50 text-rose-700' : 'bg-slate-50 text-slate-600'}`}>{delivery.urgency || 'Normal'}</span></div>
      <div className="mt-auto flex items-end justify-between gap-3 border-t border-slate-100 pt-5 mt-5"><div><p className="text-xs text-slate-500">Offer</p><p className="text-2xl font-bold text-emerald-700">₹{Number(delivery.price).toLocaleString('en-IN')}</p></div>{delivery.isOwn ? <Link to="/my-deliveries" className="rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50">Manage request</Link> : canAccept ? <button disabled={acceptingId === delivery._id} onClick={() => accept(delivery._id)} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">{acceptingId === delivery._id ? 'Accepting…' : 'Accept request'}{acceptingId !== delivery._id && <ArrowRight size={15}/>}</button> : <Link to="/profile/settings/verify" className="rounded-xl border border-blue-200 px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">Verify to accept</Link>}</div>
      <p className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-400"><ShieldCheck size={13}/>Only one verified partner can accept this request.</p>
    </article>)}</div>}
    {!loading && <div className="mt-8 text-center"><Link to="/my-deliveries" className="text-sm font-semibold text-blue-700 hover:underline">View your accepted deliveries and requests</Link></div>}
  </main></div>;
};

export default ExploreDeliveries;
