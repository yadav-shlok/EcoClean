"use client";

import dynamic from "next/dynamic";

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

const EventMapLeaflet = dynamic(() => import("./EventMapLeaflet"), {
    ssr: false,
    loading: () => (
        <div className="w-full min-h-[350px] rounded-xl flex items-center justify-center bg-gray-100 text-sm text-gray-500">
            Loading map...
        </div>
    ),
});

export default function EventMap(props: EventMapProps) {
    return <EventMapLeaflet {...props} />;
}
