"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { CalendarDays, Loader2, MapPin, Recycle, Save } from "lucide-react";
import EventMap from "@/components/maps/EventMap";

interface EditableEvent {
    id: string;
    title: string;
    description: string;
    date: string;
    wasteGoalKg: number;
    location: string;
    latitude: number;
    longitude: number;
    status: "UPCOMING" | "ONGOING" | "COMPLETED";
}

export default function EditEventForm({ event }: { event: EditableEvent }) {
    const router = useRouter();
    const [title, setTitle] = useState(event.title);
    const [description, setDescription] = useState(event.description);
    const [date, setDate] = useState(new Date(event.date).toISOString().slice(0, 16));
    const [wasteGoalKg, setWasteGoalKg] = useState(event.wasteGoalKg.toString());
    const [location, setLocation] = useState(event.location);
    const [latitude, setLatitude] = useState(event.latitude);
    const [longitude, setLongitude] = useState(event.longitude);
    const [isSaving, setIsSaving] = useState(false);
    const [isGeocoding, setIsGeocoding] = useState(false);
    const geocodeRequestRef = useRef(0);

    useEffect(() => {
        const address = location.trim();
        if (address.length < 3) {
            setIsGeocoding(false);
            return;
        }

        const requestId = ++geocodeRequestRef.current;
        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            setIsGeocoding(true);
            try {
                const res = await fetch(
                    `/api/geocode?address=${encodeURIComponent(address)}`,
                    { signal: controller.signal }
                );
                if (!res.ok) return;
                const data = await res.json();
                if (
                    requestId === geocodeRequestRef.current &&
                    typeof data.latitude === "number" &&
                    typeof data.longitude === "number"
                ) {
                    setLatitude(data.latitude);
                    setLongitude(data.longitude);
                    if (typeof data.formattedAddress === "string") {
                        setLocation(data.formattedAddress);
                    }
                }
            } catch (error) {
                if (!(error instanceof DOMException && error.name === "AbortError")) {
                    // preserve existing pin when geocoding fails
                }
            } finally {
                if (requestId === geocodeRequestRef.current) {
                    setIsGeocoding(false);
                }
            }
        }, 500);

        return () => {
            controller.abort();
            window.clearTimeout(timer);
        };
    }, [location]);

    async function handleSave(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setIsSaving(true);

        try {
            const res = await fetch(`/api/events/${event.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title,
                    description,
                    date: new Date(date).toISOString(),
                    wasteGoalKg: Number(wasteGoalKg),
                    location,
                    latitude,
                    longitude,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || "Failed to update event");
            }

            toast.success("Event updated successfully");
            router.push("/dashboard/organizer");
            router.refresh();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "Failed to update event");
        } finally {
            setIsSaving(false);
        }
    }

    return (
        <form onSubmit={handleSave} className="space-y-6">
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
                <div>
                    <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                        Title
                    </label>
                    <input
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                    />
                </div>
                <div>
                    <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                        Description
                    </label>
                    <textarea
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        rows={4}
                        required
                        className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-green-500 focus:border-green-500 resize-none"
                    />
                </div>
                <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                        <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                            Date
                        </label>
                        <div className="relative">
                            <CalendarDays
                                size={16}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                                type="datetime-local"
                                value={date}
                                onChange={(e) => setDate(e.target.value)}
                                required
                                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                            Waste Goal (kg)
                        </label>
                        <div className="relative">
                            <Recycle
                                size={16}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                            />
                            <input
                                type="number"
                                step="0.1"
                                min="1"
                                value={wasteGoalKg}
                                onChange={(e) => setWasteGoalKg(e.target.value)}
                                required
                                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                            />
                        </div>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
                <h2 className="font-semibold text-gray-900">📍 Edit Location</h2>
                <p className="text-xs text-gray-500">
                    Current location: {location}
                </p>
                <div className="relative">
                    <MapPin
                        size={16}
                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                    />
                    <input
                        type="text"
                        value={location}
                        onChange={(e) => setLocation(e.target.value)}
                        placeholder="Search location"
                        required
                        className="w-full pl-10 pr-10 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                    />
                    {isGeocoding ? (
                        <Loader2
                            size={16}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 animate-spin"
                        />
                    ) : null}
                </div>

                <EventMap
                    latitude={latitude}
                    longitude={longitude}
                    title={title || "Event"}
                    location={location}
                    interactive
                    onLocationSelect={(nextLat, nextLng, address) => {
                        setLatitude(nextLat);
                        setLongitude(nextLng);
                        setLocation(address);
                    }}
                    className="w-full min-h-[300px] h-[40vh] max-h-[420px] rounded-xl border border-gray-200"
                />
                <p className="text-xs text-gray-400">
                    Search using address or click directly on map.
                    Lat: {latitude.toFixed(4)}, Lng: {longitude.toFixed(4)}
                </p>
            </div>

            <button
                type="submit"
                disabled={isSaving}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 rounded-lg bg-green-600 text-white text-sm font-semibold hover:bg-green-700 disabled:opacity-60"
            >
                {isSaving ? (
                    <>
                        <Loader2 size={16} className="animate-spin" />
                        Saving...
                    </>
                ) : (
                    <>
                        <Save size={16} /> 💾 Save Changes
                    </>
                )}
            </button>
        </form>
    );
}
