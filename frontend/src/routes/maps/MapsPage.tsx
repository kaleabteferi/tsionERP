import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import 'leaflet/dist/leaflet.css';
import { MapPin } from 'lucide-react';
import { useSupermarkets } from '../../hooks/useSupermarkets';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { fmtE } from '../../lib/money';

// react-leaflet's default marker icon paths break under Vite's bundling —
// point them at the actual hashed asset URLs instead.
const markerIconInstance = L.icon({
  iconUrl: markerIcon,
  iconRetinaUrl: markerIcon2x,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
});

const ADDIS_ABABA_CENTER: [number, number] = [9.0227, 38.7469];

export function MapsPage() {
  const { data: supermarkets, isLoading } = useSupermarkets({ status: 'Active' });

  const pinned = useMemo(
    () => (supermarkets ?? []).filter((s) => s.lat !== null && s.lng !== null),
    [supermarkets]
  );

  if (isLoading) return <Skeleton className="h-[500px]" />;

  if (!pinned.length) {
    return (
      <EmptyState
        icon={MapPin}
        title="No supermarkets with a location yet"
        description="Add latitude/longitude when editing a supermarket to see it here."
      />
    );
  }

  const center: [number, number] = [Number(pinned[0].lat), Number(pinned[0].lng)];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[280px_1fr] gap-3 h-[calc(100dvh-140px)] min-h-[420px]">
      <div className="overflow-y-auto space-y-2 order-2 lg:order-1">
        {pinned.map((s) => (
          <Link
            key={s.id}
            to={`/supermarkets/${s.id}`}
            className="block bg-bg-primary border border-border-tertiary rounded-lg shadow-sm p-3 hover:border-brand-300"
          >
            <div className="text-[12.5px] font-medium text-text-primary">{s.name}</div>
            {s.branch && <div className="text-[11px] text-text-secondary">{s.branch}</div>}
            <div className="text-[11px] text-text-tertiary mt-1">Outstanding: {fmtE(s.outstanding)}</div>
          </Link>
        ))}
      </div>
      <div className="rounded-lg overflow-hidden border border-border-tertiary shadow-sm order-1 lg:order-2 min-h-[300px]">
        <MapContainer center={pinned.length === 1 ? center : ADDIS_ABABA_CENTER} zoom={pinned.length === 1 ? 14 : 12} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          {pinned.map((s) => (
            <Marker key={s.id} position={[Number(s.lat), Number(s.lng)]} icon={markerIconInstance}>
              <Popup>
                <div className="font-medium">{s.name}</div>
                {s.branch && <div className="text-xs">{s.branch}</div>}
                <div className="text-xs mt-1">Outstanding: {fmtE(s.outstanding)}</div>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
