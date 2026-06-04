"use client";

import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";

interface EventMapProps {
    latitude: number;
    longitude: number;
    title?: string;
    location?: string;
    className?: string;
    interactive?: boolean;
    userLatitude?: number;
    userLongitude?: number;
    routeToUser?: boolean;
    onLocationSelect?: (lat: number, lng: number, address: string) => void;
}

export default function EventMapLeaflet({
    latitude,
    longitude,
    title,
    location,
    className = "w-full h-64 rounded-xl",
    interactive = false,
    userLatitude,
    userLongitude,
    routeToUser = false,
    onLocationSelect,
}: EventMapProps) {
    const eventPosition = useMemo<[number, number]>(
        () => [latitude, longitude],
        [latitude, longitude]
    );
    const userPosition = useMemo<[number, number] | null>(
        () =>
            typeof userLatitude === "number" && typeof userLongitude === "number"
                ? [userLatitude, userLongitude]
                : null,
        [userLatitude, userLongitude]
    );
    const markerIcon = useMemo(
        () =>
            L.divIcon({
                className: "event-map-marker",
                html: '<div style="width:14px;height:14px;background:#16a34a;border:2px solid #fff;border-radius:9999px;box-shadow:0 1px 4px rgba(0,0,0,.35)"></div>',
                iconSize: [14, 14],
                iconAnchor: [7, 7],
            }),
        []
    );
    const userIcon = useMemo(
        () =>
            L.divIcon({
                className: "event-map-user-marker",
                html: '<div style="width:18px;height:18px;background:#2563eb;border:3px solid #fff;border-radius:9999px;box-shadow:0 1px 6px rgba(37,99,235,.55)"></div>',
                iconSize: [18, 18],
                iconAnchor: [9, 9],
            }),
        []
    );

    return (
        <MapContainer
            center={eventPosition}
            zoom={14}
            scrollWheelZoom={interactive}
            className={className}
        >
            <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            <MapPositionSync eventPosition={eventPosition} userPosition={userPosition} />
            {routeToUser && userPosition ? (
                <Polyline
                    positions={[userPosition, eventPosition]}
                    pathOptions={{ color: "#2563eb", weight: 4, opacity: 0.75 }}
                />
            ) : null}
            <Marker position={eventPosition} icon={markerIcon}>
                <Popup>
                    <div className="text-sm">
                        <p className="font-semibold">{title || "Event"}</p>
                        {location ? <p className="text-gray-500">{location}</p> : null}
                    </div>
                </Popup>
            </Marker>
            {userPosition ? (
                <Marker position={userPosition} icon={userIcon}>
                    <Popup>
                        <div className="text-sm">
                            <p className="font-semibold">Your current location</p>
                        </div>
                    </Popup>
                </Marker>
            ) : null}
            {interactive && onLocationSelect ? (
                <MapClickHandler onLocationSelect={onLocationSelect} markerIcon={markerIcon} />
            ) : null}
        </MapContainer>
    );
}

function MapPositionSync({
    eventPosition,
    userPosition,
}: {
    eventPosition: [number, number];
    userPosition: [number, number] | null;
}) {
    const map = useMap();

    useEffect(() => {
        if (userPosition) {
            map.fitBounds([userPosition, eventPosition], {
                animate: true,
                padding: [40, 40],
                maxZoom: 15,
            });
            return;
        }

        map.setView(eventPosition, map.getZoom(), { animate: true });
    }, [eventPosition, map, userPosition]);

    return null;
}

function MapClickHandler({
    onLocationSelect,
    markerIcon,
}: {
    onLocationSelect: (lat: number, lng: number, address: string) => void;
    markerIcon: L.DivIcon;
}) {
    const [selected, setSelected] = useState<[number, number] | null>(null);
    useMapEvents({
        click: async (e) => {
            const lat = e.latlng.lat;
            const lng = e.latlng.lng;
            setSelected([lat, lng]);
            let address = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
            try {
                const res = await fetch(
                    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
                );
                if (res.ok) {
                    const data = await res.json();
                    if (data?.display_name) address = data.display_name;
                }
            } catch {
                // Keep lat/lng fallback if reverse geocoding fails.
            }
            onLocationSelect(lat, lng, address);
        },
    });
    if (!selected) return null;
    return <Marker position={selected} icon={markerIcon} />;
}
