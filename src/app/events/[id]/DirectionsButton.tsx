"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Loader2, MapPin } from "lucide-react";

interface DirectionsButtonProps {
    eventLatitude: number;
    eventLongitude: number;
    onCurrentLocation?: (latitude: number, longitude: number, accuracy: number) => void;
}

export default function DirectionsButton({
    eventLatitude,
    eventLongitude,
    onCurrentLocation,
}: DirectionsButtonProps) {
    const [loading, setLoading] = useState(false);

    function handleGetDirections() {
        const eventLat = eventLatitude;
        const eventLng = eventLongitude;

        if (!Number.isFinite(eventLat) || !Number.isFinite(eventLng)) {
            toast.error("Event location is unavailable");
            return;
        }

        if (!navigator.geolocation) {
            const fallbackUrl = `https://www.google.com/maps/search/?api=1&query=${eventLat},${eventLng}`;
            window.open(fallbackUrl, "_blank", "noopener,noreferrer");
            toast.error("Enable location access for directions");
            return;
        }

        setLoading(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const userLat = position.coords.latitude;
                const userLng = position.coords.longitude;
                const accuracy = position.coords.accuracy;

                onCurrentLocation?.(userLat, userLng, accuracy);

                const url = `https://www.google.com/maps/dir/?api=1&origin=${userLat},${userLng}&destination=${eventLat},${eventLng}&travelmode=driving`;

                console.log("User Location:", userLat, userLng);
                console.log("Event Location:", eventLat, eventLng);
                console.log("Directions URL:", url);

                window.open(url, "_blank", "noopener,noreferrer");
                setLoading(false);
            },
            () => {
                const fallbackUrl = `https://www.google.com/maps/search/?api=1&query=${eventLat},${eventLng}`;
                window.open(fallbackUrl, "_blank", "noopener,noreferrer");
                toast.error("Enable location access for directions");
                setLoading(false);
            },
            {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0,
            }
        );
    }

    return (
        <button
            type="button"
            onClick={handleGetDirections}
            disabled={loading}
            className="inline-flex items-center gap-2 mt-4 px-4 py-2 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700 disabled:opacity-60 disabled:cursor-not-allowed"
        >
            {loading ? (
                <Loader2 size={16} className="animate-spin" />
            ) : (
                <MapPin size={16} />
            )}
            {loading ? "Getting location..." : "Get Directions"}
        </button>
    );
}
