"use client";

import { useState } from "react";
import EventMap from "@/components/maps/EventMap";
import DirectionsButton from "./DirectionsButton";

interface EventLocationMapProps {
    latitude: number;
    longitude: number;
    title: string;
    location: string;
}

export default function EventLocationMap({
    latitude,
    longitude,
    title,
    location,
}: EventLocationMapProps) {
    const [userLocation, setUserLocation] = useState<{
        latitude: number;
        longitude: number;
        accuracy: number;
    } | null>(null);

    return (
        <>
            <EventMap
                latitude={latitude}
                longitude={longitude}
                title={title}
                location={location}
                userLatitude={userLocation?.latitude}
                userLongitude={userLocation?.longitude}
                routeToUser={!!userLocation}
                className="w-full min-h-[350px] rounded-xl"
            />
            <div className="flex flex-col items-start gap-2">
                <DirectionsButton
                    eventLatitude={latitude}
                    eventLongitude={longitude}
                    onCurrentLocation={(currentLatitude, currentLongitude, accuracy) => {
                        setUserLocation({
                            latitude: currentLatitude,
                            longitude: currentLongitude,
                            accuracy,
                        });
                    }}
                />
                {userLocation ? (
                    <p className="text-xs text-gray-500">
                        Using your current location: {userLocation.latitude.toFixed(5)},{" "}
                        {userLocation.longitude.toFixed(5)}
                        {Number.isFinite(userLocation.accuracy)
                            ? ` (about ${Math.round(userLocation.accuracy)}m accuracy)`
                            : ""}
                    </p>
                ) : null}
            </div>
        </>
    );
}
