"use client";

import { divIcon } from "leaflet";
import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";

const markerIcon = divIcon({
  className: "space-map-marker",
  html: '<span aria-hidden="true"></span>',
  iconSize: [28, 36],
  iconAnchor: [14, 34],
});

function ClickHandler({
  onPick,
}: {
  onPick: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click: (event) => onPick(event.latlng.lat, event.latlng.lng),
  });
  return null;
}

/** Tıklanan noktaya pin koyan harita (#23). Yalnız istemcide yüklenir. */
export function LocationPickerMap({
  point,
  onPick,
}: {
  point: [number, number] | null;
  onPick: (lat: number, lng: number) => void;
}) {
  return (
    <MapContainer
      center={point ?? [39, 35]}
      zoom={point ? 14 : 5}
      scrollWheelZoom={false}
      className="h-[320px] w-full rounded-2xl"
      aria-label="Konum seçme haritası"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> katkıcıları'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <ClickHandler onPick={onPick} />
      {point ? <Marker position={point} icon={markerIcon} /> : null}
    </MapContainer>
  );
}
