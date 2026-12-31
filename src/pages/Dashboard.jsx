import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/authContext';
import { ArrowUpRight, BadgeCheck, Package, Wallet, Star, Clock3, UserRound, RefreshCw } from 'lucide-react';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/ui/LoadingSpinner';

const money = (value) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(Number(value) || 0);
const sampleMonths = Array.from({ length: 6 }, (_, index) => {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() - (5 - index));
  return { key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`, label: date.toLocaleString('en', { month: 'short' }), value: 0 };
});
const sampleData = {
  users: {
    totalDeliveries: 6, completedDeliveries: 3, pendingDeliveries: 2, totalSpent: 4850, averageRating: 4.7,
    deliveryHistory: sampleMonths,
    spendingHistory: sampleMonths.map((month, index) => ({ ...month, value: [0, 0, 650, 1200, 850, 2150][index] })),
    recentDeliveries: [
      { _id: 'sample-1', title: 'Documents to Connaught Place', status: 'in-progress', price: 650, createdAt: new Date().toISOString() },
      { _id: 'sample-2', title: 'Birthday cake delivery', status: 'completed', price: 1200, createdAt: new Date(Date.now() - 86400000 * 3).toISOString() },
      { _id: 'sample-3', title: 'Books from the campus store', status: 'pending', price: 850, createdAt: new Date(Date.now() - 86400000 * 8).toISOString() },
    ],
  },
  partner: {
    totalDeliveries: 12, totalEarnings: 9360, averageRating: 4.8, averageDeliveryTime: 38,
    deliveryHistory: sampleMonths.map((month, index) => ({ ...month, value: [0, 1, 2, 2, 3, 4][index] })),
    earningsHistory: sampleMonths.map((month, index) => ({ ...month, value: [0, 780, 1560, 1560, 2340, 3120][index] })),
    ratingHistory: sampleMonths.map((month, index) => ({ ...month, value: [0, 4.5, 4.8, 4.7, 4.9, 4.8][index] })),
    recentDeliveries: [
      { _id: 'sample-p1', title: 'Laptop accessories to Saket', userName: 'Aarav Sharma', earnings: 720, completedAt: new Date(Date.now() - 86400000).toISOString() },
      { _id: 'sample-p2', title: 'Grocery package delivery', userName: 'Meera Kapoor', earnings: 560, completedAt: new Date(Date.now() - 86400000 * 4).toISOString() },
      { _id: 'sample-p3', title: 'Documents to Connaught Place', userName: 'Rohan Verma', earnings: 840, completedAt: new Date(Date.now() - 86400000 * 7).toISOString() },
    ],
  },
};

function MiniChart({ title, data = [], format = (value) => value, icon: Icon, color = 'blue', summaryValue }) {
  const [selectedKey, setSelectedKey] = useState('');
  const max = Math.max(...data.map((item) => item.value), 1);
  const colors = { blue: 'bg-blue-500/80', emerald: 'bg-emerald-500/80', violet: 'bg-violet-500/80' };
  const iconColors = { blue: 'bg-blue-50 text-blue-600', emerald: 'bg-emerald-50 text-emerald-600', violet: 'bg-violet-50 text-violet-600' };
  const selected = data.find((item) => item.key === selectedKey);
  const total = data.reduce((sum, item) => sum + item.value, 0);
  return <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="mb-5 flex items-center justify-between"><div><p className="text-sm font-medium text-slate-500">{title}</p><p className="mt-1 text-2xl font-semibold text-slate-900">{selected ? format(selected.value) : summaryValue || format(total)}</p><p className="mt-1 text-xs text-slate-500">{selected ? `${selected.label} · selected month` : 'Last 6 months · click a bar for details'}</p></div><span className={`rounded-xl p-2.5 ${iconColors[color]}`}><Icon size={19} /></span></div>
    <div className="flex h-32 items-end gap-2" aria-label={`${title} over the last six months`}>
      {data.map((item) => {
        const isSelected = selected?.key === item.key;
        return <button key={item.key} type="button" onClick={() => setSelectedKey(isSelected ? '' : item.key)} aria-pressed={isSelected} aria-label={`${item.label}: ${format(item.value)}. ${isSelected ? 'Click to clear selection.' : 'Click to select this month.'}`} title={`${item.label}: ${format(item.value)}`} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-2 rounded-lg px-1 outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">
          <span className={`text-[10px] transition-colors ${isSelected ? 'font-semibold text-slate-800' : 'text-slate-400 group-hover:text-slate-700'}`}>{format(item.value)}</span>
          <span className={`block w-full max-w-8 rounded-t-md transition-all duration-300 group-hover:brightness-110 ${colors[color]} ${isSelected ? 'ring-2 ring-slate-800 ring-offset-2' : ''}`} style={{ height: `${Math.max(item.value ? 12 : 3, (item.value / max) * 72)}%` }} />
          <span className={`text-[10px] ${isSelected ? 'font-semibold text-slate-800' : 'text-slate-400 group-hover:text-slate-700'}`}>{item.label}</span>
        </button>;
      })}
    </div>
  </section>;
}

function Metric({ label, value, note, icon: Icon, tone }) {
  return <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-start justify-between"><div><p className="text-sm font-medium text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">{value}</p></div><span className={`rounded-xl p-2.5 ${tone}`}><Icon size={19} /></span></div><p className="mt-3 text-xs text-slate-500">{note}</p></div>;
}

const Dashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('users');
  const [data, setData] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);
  const [demoMode, setDemoMode] = useState(false);
  const savedUser = (() => {
    try { return JSON.parse(localStorage.getItem('user') || 'null'); } catch { return null; }
  })();
  const userId = user?._id || user?.id || savedUser?._id || savedUser?.id;

  useEffect(() => {
    if (authLoading) return;
    if (demoMode) {
      setData(sampleData[activeTab === 'users' ? 'users' : 'partner']);
      setLoading(false);
      setError('');
      return;
    }
    if (!userId) {
      setLoading(false);
      setError('Your account ID is missing from the session. Restart the backend server, then sign out and sign in again.');
      return;
    }
    let cancelled = false;
    const load = async () => {
      setLoading(true); setError('');
      try {
        const [statsResponse, profileResponse] = await Promise.all([
          axios.get(`/api/dashboard/${activeTab === 'users' ? 'user' : 'partner'}/${userId}`, { timeout: 12000 }),
          axios.get('http://localhost:5000/api/auth/profile', { timeout: 12000 }),
        ]);
        if (!cancelled) { setData(statsResponse.data); setProfile(profileResponse.data); }
      } catch (err) {
        if (!cancelled) setError(err.response?.data?.message || 'We couldn’t load your dashboard. Please try again.');
      } finally { if (!cancelled) setLoading(false); }
    };
    load();
    return () => { cancelled = true; };
  }, [activeTab, authLoading, userId, refreshKey, demoMode]);

  if (authLoading || !user) return <LoadingSpinner />;
  const isPartner = demoMode || (profile?.verificationStatus || user?.verificationStatus) === 'Approved';
  const name = profile?.username || user.username || 'there';
  const empty = activeTab === 'users' ? data?.totalDeliveries === 0 : !isPartner;

  return <div className="min-h-screen bg-slate-50"><Navbar /><main className="mx-auto max-w-7xl px-4 pb-12 pt-24 sm:px-6 lg:px-8">
    <div className="mb-7 flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm font-medium text-blue-600">Your PeerShip overview</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Welcome back, {name.split(' ')[0]}</h1><p className="mt-2 text-slate-500">Here’s what’s happening with your deliveries.</p>{demoMode && <p className="mt-2 text-xs font-medium text-amber-700">Sample preview · these records are not saved to your account</p>}</div><div className="flex gap-2"><button onClick={() => { setDemoMode((enabled) => !enabled); setError(''); }} className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-4 py-2.5 text-sm font-medium text-blue-700 hover:bg-blue-50">{demoMode ? 'Exit sample preview' : 'Preview sample data'}</button><button onClick={() => { if (demoMode) setDemoMode(false); setRefreshKey((key) => key + 1); }} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"><RefreshCw size={16} /> Refresh</button></div></div>
    <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"><div className="flex flex-wrap items-center gap-4"><img src={profile?.profilePicture || user.profilePicture || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}`} alt="" className="h-14 w-14 rounded-full object-cover ring-2 ring-blue-100"/><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold text-slate-900">{name}</h2>{isPartner && <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"><BadgeCheck size={14} /> {profile?.verificationStatus === 'Approved' ? 'Verified partner' : profile?.verificationStatus || 'Partner'}</span>}</div><p className="mt-1 truncate text-sm text-slate-500">{profile?.email || user.email}{profile?.phone ? ` · ${profile.phone}` : ''}</p></div><button onClick={() => navigate('/profile/settings/account')} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700">Edit profile</button></div></div>
    <div className="mb-6 flex gap-6 border-b border-slate-200" role="tablist"><button role="tab" aria-selected={activeTab === 'users'} onClick={() => setActiveTab('users')} className={`border-b-2 px-1 pb-3 text-sm font-medium ${activeTab === 'users' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>My deliveries</button><button role="tab" aria-selected={activeTab === 'deliveryPartner'} onClick={() => setActiveTab('deliveryPartner')} className={`border-b-2 px-1 pb-3 text-sm font-medium ${activeTab === 'deliveryPartner' ? 'border-blue-600 text-blue-700' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>Delivery partner</button></div>
    {loading ? <div className="py-16"><LoadingSpinner /></div> : error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center"><p className="text-sm text-rose-700">{error}</p><button onClick={() => setActiveTab((tab) => tab === 'users' ? 'deliveryPartner' : 'users')} className="mt-3 text-sm font-semibold text-rose-800">Switch dashboard</button></div> : empty ? <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-sm"><span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><Package size={22}/></span><h2 className="mt-4 text-lg font-semibold text-slate-900">{activeTab === 'users' ? 'No delivery requests yet' : 'Not a delivery partner yet'}</h2><p className="mx-auto mt-2 max-w-md text-sm text-slate-500">{activeTab === 'users' ? 'Create your first delivery request and track it here.' : 'Register as a delivery partner to start accepting deliveries and earning.'}</p><button onClick={() => navigate(activeTab === 'users' ? '/post' : '/profile/settings/verify')} className="mt-6 inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-blue-700">{activeTab === 'users' ? 'Post a delivery' : 'Become a partner'}<ArrowUpRight size={16}/></button></div> : activeTab === 'users' ? <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Total deliveries" value={data.totalDeliveries} note={`${data.completedDeliveries} completed`} icon={Package} tone="bg-blue-50 text-blue-600"/><Metric label="In progress" value={data.pendingDeliveries} note="Requests being arranged or delivered" icon={Clock3} tone="bg-amber-50 text-amber-600"/><Metric label="Total spent" value={money(data.totalSpent)} note="Across completed payments" icon={Wallet} tone="bg-emerald-50 text-emerald-600"/><Metric label="Reviews given" value={Number(data.averageRating).toFixed(1)} note="Your average rating" icon={Star} tone="bg-violet-50 text-violet-600"/></div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2"><MiniChart title="Delivery activity" data={data.deliveryHistory} icon={Package}/><MiniChart title="Previous transactions" data={data.spendingHistory} format={money} icon={Wallet} color="emerald"/></div>
      <Recent title="Recent deliveries" items={data.recentDeliveries} userMode />
    </> : <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><Metric label="Completed deliveries" value={data.totalDeliveries} note="Successfully delivered" icon={Package} tone="bg-blue-50 text-blue-600"/><Metric label="Total earnings" value={money(data.totalEarnings)} note="Your partner share" icon={Wallet} tone="bg-emerald-50 text-emerald-600"/><Metric label="Partner rating" value={Number(data.averageRating).toFixed(1)} note="Average customer rating" icon={Star} tone="bg-amber-50 text-amber-600"/><Metric label="Avg. delivery time" value={`${data.averageDeliveryTime} min`} note="For completed deliveries" icon={Clock3} tone="bg-violet-50 text-violet-600"/></div>
      <div className="mt-5 grid gap-4 lg:grid-cols-3"><MiniChart title="Deliveries" data={data.deliveryHistory} icon={Package}/><MiniChart title="Earnings" data={data.earningsHistory} format={money} icon={Wallet} color="emerald"/><MiniChart title="Rating trend" data={data.ratingHistory} format={(value) => `${Number(value).toFixed(1)} / 5`} summaryValue={`${Number(data.averageRating).toFixed(1)} / 5`} icon={Star} color="violet"/></div>
      <Recent title="Recent completed deliveries" items={data.recentDeliveries}/>
    </>}
  </main></div>;
};

function Recent({ title, items = [], userMode = false }) {
  return <section className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="border-b border-slate-100 px-5 py-4"><h2 className="font-semibold text-slate-900">{title}</h2></div>{!items.length ? <p className="px-5 py-10 text-center text-sm text-slate-500">Your delivery activity will appear here.</p> : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3 font-medium">Delivery</th>{!userMode && <th className="px-5 py-3 font-medium">Customer</th>}<th className="px-5 py-3 font-medium">{userMode ? 'Status' : 'Earned'}</th><th className="px-5 py-3 font-medium">Date</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => <tr key={item._id}><td className="max-w-xs truncate px-5 py-3.5 font-medium text-slate-800">{item.title}</td>{!userMode && <td className="px-5 py-3.5 text-slate-600">{item.userName}</td>}<td className="px-5 py-3.5">{userMode ? <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-medium capitalize text-blue-700">{item.status}</span> : <span className="text-slate-700">{money(item.earnings)}</span>}</td><td className="whitespace-nowrap px-5 py-3.5 text-slate-500">{item.completedAt || item.createdAt ? new Date(item.completedAt || item.createdAt).toLocaleDateString() : '—'}</td></tr>)}</tbody></table></div>}</section>;
}

export default Dashboard;
