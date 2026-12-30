import React, { useMemo, useState } from 'react';
import { Crosshair, ExternalLink, MapPin, Minus, Plus } from 'lucide-react';
import { toast } from 'sonner';

interface Props {
  latitude: number;
  longitude: number;
  radiusMeters: number;
  onChange: (lat: number, lng: number) => void;
}

function latLngToTileFloat(lat: number, lng: number, zoom: number) {
  const n = Math.pow(2, zoom);
  const clampedLat = Math.max(-85, Math.min(85, lat));
  const latRad = (clampedLat * Math.PI) / 180;
  const x = ((lng + 180) / 360) * n;
  const y =
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return { x, y };
}

function tileFloatToLatLng(x: number, y: number, zoom: number) {
  const n = Math.pow(2, zoom);
  const lng = (x / n) * 360 - 180;
  const latRad = Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / n)));
  const lat = (latRad * 180) / Math.PI;
  return {
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
  };
}

export const LocationMapPicker: React.FC<Props> = ({
  latitude,
  longitude,
  radiusMeters,
  onChange,
}) => {
  const [zoom, setZoom] = useState(17);
  const [capturingGps, setCapturingGps] = useState(false);

  const safeLat = Number.isFinite(latitude) && latitude !== 0 ? latitude : -8.56782;
  const safeLng = Number.isFinite(longitude) && longitude !== 0 ? longitude : 116.53184;

  const { centerTileX, centerTileY, tiles, offsetPxX, offsetPxY, radiusPx } = useMemo(() => {
    const { x, y } = latLngToTileFloat(safeLat, safeLng, zoom);
    const tx = Math.floor(x);
    const ty = Math.floor(y);
    const fracX = x - tx;
    const fracY = y - ty;

    const tileList: Array<{ key: string; url: string; dx: number; dy: number }> = [];
    const maxIndex = Math.pow(2, zoom) - 1;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const curY = ty + dy;
        if (curY < 0 || curY > maxIndex) continue;
        const wrappedX = ((tx + dx) % (maxIndex + 1) + (maxIndex + 1)) % (maxIndex + 1);
        tileList.push({
          key: `${zoom}-${wrappedX}-${curY}`,
          url: `https://tile.openstreetmap.org/${zoom}/${wrappedX}/${curY}.png`,
          dx,
          dy,
        });
      }
    }

    const latRad = (safeLat * Math.PI) / 180;
    const metersPerPx = (156543.03392 * Math.cos(latRad)) / Math.pow(2, zoom);
    const rPx = Math.max(12, Math.min(220, radiusMeters / Math.max(0.05, metersPerPx)));

    return {
      centerTileX: x,
      centerTileY: y,
      tiles: tileList,
      offsetPxX: fracX * 256,
      offsetPxY: fracY * 256,
      radiusPx: rPx,
    };
  }, [safeLat, safeLng, zoom, radiusMeters]);

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left - rect.width / 2;
    const clickY = e.clientY - rect.top - rect.height / 2;
    const nextX = centerTileX + clickX / 256;
    const nextY = centerTileY + clickY / 256;
    const next = tileFloatToLatLng(nextX, nextY, zoom);
    onChange(next.lat, next.lng);
  };

  const handleCaptureBrowserGps = () => {
    if (!navigator.geolocation) {
      toast.error('Browser/perangkat tidak mendukung pembacaan GPS langsung.');
      return;
    }
    setCapturingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCapturingGps(false);
        onChange(Number(pos.coords.latitude.toFixed(6)), Number(pos.coords.longitude.toFixed(6)));
        toast.success(
          `Titik lokasi GPS berhasil diambil (akurasi ±${Math.round(pos.coords.accuracy)} m).`
        );
      },
      (err) => {
        setCapturingGps(false);
        toast.error(`Gagal mengambil GPS: ${err.message}`);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <span className="text-[11px] font-semibold text-text-secondary dark:text-text-darkSecondary">
          Klik peta untuk memindahkan pin titik kegiatan (lingkaran hijau = area radius {radiusMeters} m)
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleCaptureBrowserGps}
            disabled={capturingGps}
            className="min-h-[34px] px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1.5 disabled:opacity-60"
          >
            <Crosshair size={13} />
            <span>{capturingGps ? 'Mencari GPS...' : 'Ambil GPS Saya'}</span>
          </button>
          <a
            href={`https://www.google.com/maps?q=${safeLat},${safeLng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[34px] px-2.5 py-1 rounded-lg border border-[#DCE5E0] dark:border-[#273B31] text-[11px] font-semibold flex items-center gap-1 hover:bg-[#F2F6F4] dark:hover:bg-[#182921]"
          >
            <ExternalLink size={12} />
            <span>Buka GMaps</span>
          </a>
        </div>
      </div>

      <div
        onClick={handleMapClick}
        role="button"
        tabIndex={0}
        aria-label="Peta pemilih koordinat kegiatan"
        className="relative w-full h-56 rounded-2xl overflow-hidden border border-[#DCE5E0] dark:border-[#273B31] bg-[#E8F0EC] dark:bg-[#13201A] cursor-crosshair select-none"
      >
        {/* Slippy Map Tile Layer */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(16,185,129,0.08) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,185,129,0.08) 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        >
          {tiles.map((t) => (
            <img
              key={t.key}
              src={t.url}
              alt=""
              loading="lazy"
              draggable={false}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).style.opacity = '0';
              }}
              className="absolute w-[256px] h-[256px] max-w-none"
              style={{
                left: `calc(50% + ${t.dx * 256 - offsetPxX}px)`,
                top: `calc(50% + ${t.dy * 256 - offsetPxY}px)`,
              }}
            />
          ))}
        </div>

        {/* Geofence Circle Preview */}
        <div
          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-emerald-600 bg-emerald-500/20 pointer-events-none transition-all duration-150"
          style={{
            width: `${radiusPx * 2}px`,
            height: `${radiusPx * 2}px`,
          }}
        />

        {/* Center Target Pin */}
        <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-full pointer-events-none drop-shadow">
          <div className="w-8 h-8 rounded-full bg-red-600 text-white border-2 border-white flex items-center justify-center shadow-lg">
            <MapPin size={16} />
          </div>
        </div>

        {/* Zoom Controls */}
        <div
          className="absolute right-2.5 top-2.5 flex flex-col gap-1 z-10"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(18, z + 1))}
            aria-label="Perbesar peta"
            className="w-8 h-8 rounded-lg bg-white/95 dark:bg-[#121D18]/95 border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-center shadow text-text-primary dark:text-text-darkPrimary"
          >
            <Plus size={15} />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(13, z - 1))}
            aria-label="Perkecil peta"
            className="w-8 h-8 rounded-lg bg-white/95 dark:bg-[#121D18]/95 border border-[#DCE5E0] dark:border-[#273B31] flex items-center justify-center shadow text-text-primary dark:text-text-darkPrimary"
          >
            <Minus size={15} />
          </button>
        </div>

        {/* Attribution + LatLng chip */}
        <div className="absolute left-2.5 bottom-2 px-2 py-0.5 rounded-md bg-white/90 dark:bg-[#121D18]/90 text-[10px] font-mono text-text-primary dark:text-text-darkPrimary border border-[#DCE5E0]/80 pointer-events-none">
          {safeLat.toFixed(6)}, {safeLng.toFixed(6)} • © OpenStreetMap
        </div>
      </div>
    </div>
  );
};
