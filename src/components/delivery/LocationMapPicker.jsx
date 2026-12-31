import React, { useMemo, useState } from 'react';
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { LocateFixed, MapPin, Search, X } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

const INDIA_CENTER = [20.5937, 78.9629];

const pinIcon = L.divIcon({
  className: '',
  html: '<div style="width:30px;height:30px;border-radius:50% 50% 50% 0;background:#2563eb;border:3px solid white;box-shadow:0 2px 8px #0f172a66;transform:rotate(-45deg)"><span style="display:block;width:7px;height:7px;border-radius:50%;background:white;margin:9px"></span></div>',
  iconSize: [30, 38],
  iconAnchor: [15, 34],
});

function MapClick({ onPick }) {
  useMapEvents({ click: (event) => onPick(event.latlng) });
  return null;
}

function Recenter({ point }) {
  const map = useMap();
  React.useEffect(() => { if (point) map.flyTo(point, Math.max(map.getZoom(), 15), { duration: 0.45 }); }, [map, point]);
  return null;
}

export default function LocationMapPicker({ label, value, onChange }) {
  const [open, setOpen] = useState(false);
  const [point, setPoint] = useState(value?.coordinates ? [value.coordinates[1], value.coordinates[0]] : null);
  const [address, setAddress] = useState(value?.address || '');
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState('');
  const center = useMemo(() => point || INDIA_CENTER, [point]);

  const openPicker = () => {
    setPoint(value?.coordinates ? [value.coordinates[1], value.coordinates[0]] : null);
    setAddress(value?.address || '');
    setError('');
    setOpen(true);
  };

  const searchPlace = async () => {
    if (!query.trim()) return;
    setSearching(true); setError('');
    try {
      const params = new URLSearchParams({ format: 'jsonv2', q: query.trim(), limit: '5', countrycodes: 'in' });
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { headers: { Accept: 'application/json' } });
      if (!response.ok) throw new Error('Location search is temporarily unavailable.');
      const results = await response.json();
      if (!results.length) throw new Error('No matching place found. Try a nearby landmark or full address.');
      const result = results[0];
      setPoint([Number(result.lat), Number(result.lon)]);
      setAddress(result.display_name);
    } catch (searchError) { setError(searchError.message || 'Could not search this location.'); }
    finally { setSearching(false); }
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) { setError('This browser does not support current location.'); return; }
    setLocating(true); setError('');
    navigator.geolocation.getCurrentPosition(async ({ coords }) => {
      const nextPoint = [coords.latitude, coords.longitude];
      setPoint(nextPoint);
      try {
        const params = new URLSearchParams({ format: 'jsonv2', lat: String(coords.latitude), lon: String(coords.longitude) });
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, { headers: { Accept: 'application/json' } });
        const result = response.ok ? await response.json() : null;
        setAddress(result?.display_name || `${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`);
      } catch { setAddress(`${coords.latitude.toFixed(6)}, ${coords.longitude.toFixed(6)}`); }
      finally { setLocating(false); }
    }, (locationError) => {
      setError(locationError.code === 1 ? 'Allow location access or search for an address.' : 'Could not read your current location. Search for an address instead.');
      setLocating(false);
    }, { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  };

  const save = async () => {
    if (!point) { setError('Search for an address or tap the map to place a pin.'); return; }
    let resolvedAddress = address;
    if (!resolvedAddress || resolvedAddress.includes('Available after')) {
      try {
        const params = new URLSearchParams({ format: 'jsonv2', lat: String(point[0]), lon: String(point[1]) });
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?${params}`, { headers: { Accept: 'application/json' } });
        const result = response.ok ? await response.json() : null;
        resolvedAddress = result?.display_name || `${point[0].toFixed(6)}, ${point[1].toFixed(6)}`;
      } catch { resolvedAddress = `${point[0].toFixed(6)}, ${point[1].toFixed(6)}`; }
    }
    onChange({ address: resolvedAddress, coordinates: [point[1], point[0]] });
    setOpen(false);
  };

  return <>
    <div className="mt-1 flex gap-2"><button type="button" onClick={openPicker} className="flex min-h-12 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-left text-sm text-slate-800 outline-none hover:border-blue-400 focus:ring-4 focus:ring-blue-100"><MapPin size={17} className="shrink-0 text-blue-600"/><span className={value?.address ? 'line-clamp-2' : 'text-slate-400'}>{value?.address || `Choose ${label.toLowerCase()} on map`}</span></button>{value?.coordinates && <a title="Open selected point in OpenStreetMap" target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${value.coordinates[1]}&mlon=${value.coordinates[0]}#map=17/${value.coordinates[1]}/${value.coordinates[0]}`} className="flex items-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-blue-700">View</a>}</div>
    {!value?.coordinates && <p className="mt-1 text-xs text-rose-600">Select a map pin to continue.</p>}
    {open && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={`Choose ${label.toLowerCase()} location`}><div className="flex max-h-[94vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-4 sm:p-5"><div><h2 className="text-lg font-semibold text-slate-900">Choose {label.toLowerCase()}</h2><p className="mt-1 text-xs text-slate-500">Search for a place, use your location, or tap and drag the pin.</p></div><button type="button" onClick={() => setOpen(false)} aria-label="Close map" className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"><X size={19}/></button></div>
      <div className="flex flex-wrap gap-2 border-b border-slate-100 p-3 sm:p-4"><div className="flex min-w-[220px] flex-1 gap-2"><label htmlFor="map-place-search" className="sr-only">Search for a place</label><input id="map-place-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); searchPlace(); } }} placeholder="Search street, area, landmark…" className="min-w-0 flex-1 rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500"/><button type="button" onClick={searchPlace} disabled={searching} className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-3.5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"><Search size={16}/>{searching ? 'Searching' : 'Search'}</button></div><button type="button" disabled={locating} onClick={useCurrentLocation} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-semibold text-slate-700 disabled:opacity-60"><LocateFixed size={16}/>{locating ? 'Locating…' : 'Use my location'}</button></div>
      <div className="relative h-[48vh] min-h-[300px] sm:h-[55vh]"><MapContainer center={center} zoom={point ? 15 : 5} scrollWheelZoom className="h-full w-full"><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><MapClick onPick={(next) => { setPoint([next.lat, next.lng]); setAddress(''); }}/><Recenter point={point}/>{point && <Marker position={point} draggable icon={pinIcon} eventHandlers={{ dragend: (event) => { const next = event.target.getLatLng(); setPoint([next.lat, next.lng]); setAddress(''); } }}/>}</MapContainer></div>
      <div className="border-t border-slate-100 p-4 sm:p-5"><p className="line-clamp-2 text-sm text-slate-700">{address || (point ? `Pinned at ${point[0].toFixed(6)}, ${point[1].toFixed(6)}` : 'No location selected')}</p>{point && <p className="mt-1 text-xs text-slate-400">{point[0].toFixed(6)}, {point[1].toFixed(6)}</p>}{error && <p role="alert" className="mt-2 text-sm text-rose-600">{error}</p>}<div className="mt-3 flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700">Cancel</button><button type="button" onClick={save} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700">Use this location</button></div></div>
    </div></div>}
  </>;
}
