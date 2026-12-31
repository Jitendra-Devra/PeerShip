import React from 'react';
import { CircleMarker, MapContainer, Polyline, TileLayer } from 'react-leaflet';

export default function DeliveryRouteMap({ pickup, dropoff }) {
  if (!Array.isArray(pickup) || !Array.isArray(dropoff)) return null;
  const start = [pickup[1], pickup[0]];
  const end = [dropoff[1], dropoff[0]];
  const center = [(start[0] + end[0]) / 2, (start[1] + end[1]) / 2];
  return <div className="mt-4 h-40 overflow-hidden rounded-xl border border-slate-200" aria-label="Pickup and drop-off map"><MapContainer center={center} zoom={12} scrollWheelZoom={false} dragging={false} doubleClickZoom={false} zoomControl={false} className="h-full w-full"><TileLayer attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"/><Polyline positions={[start, end]} pathOptions={{ color: '#2563eb', weight: 4, dashArray: '7 8' }}/><CircleMarker center={start} radius={7} pathOptions={{ color: '#047857', fillColor: '#10b981', fillOpacity: 1 }}/><CircleMarker center={end} radius={7} pathOptions={{ color: '#be123c', fillColor: '#f43f5e', fillOpacity: 1 }}/></MapContainer></div>;
}
