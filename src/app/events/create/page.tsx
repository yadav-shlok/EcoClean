"use client";

import { useEffect, useTransition, useState, useRef } from "react";
import { createEvent } from "@/app/actions/events";
import { useRouter } from "next/navigation";
import ImageUpload from "@/components/ui/ImageUpload";
import EventMap from "@/components/maps/EventMap";
import {
    FileText,
    MapPin,
    CalendarDays,
    Recycle,
    Save,
    Loader2,
    ArrowLeft,
    Sparkles,
} from "lucide-react";
import Link from "next/link";

export default function CreateEventPage() {
    const [isPending, startTransition] = useTransition();
    const [location, setLocation] = useState("");
    const [lat, setLat] = useState(20.5937);
    const [lng, setLng] = useState(78.9629);
    const [description, setDescription] = useState("");
    const [coverImageUrl, setCoverImageUrl] = useState("");
    const [aiLoading, setAiLoading] = useState(false);
    const [aiTitleLoading, setAiTitleLoading] = useState(false);
    const [isGeocoding, setIsGeocoding] = useState(false);
    const [titleSuggestions, setTitleSuggestions] = useState<string[]>([]);
    const geocodeRequestRef = useRef(0);
    const titleRef = useRef<HTMLInputElement>(null);
    const router = useRouter();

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
                    setLat(data.latitude);
                    setLng(data.longitude);
                }
            } catch (error) {
                if (!(error instanceof DOMException && error.name === "AbortError")) {
                    // Keep the typed address and the previous valid pin if geocoding fails.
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

    function handleLocationSelect(newLat: number, newLng: number, address: string) {
        setLat(newLat);
        setLng(newLng);
        setLocation(address);
    }

    async function handleGenerateDescription() {
        const title = titleRef.current?.value;
        if (!title) { alert("Enter an event title first"); return; }
        setAiLoading(true);
        try {
            const res = await fetch("/api/content/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    eventName: title,
                    location,
                    date: "",
                    wasteTypes: [],
                    tone: "Inspiring",
                    contentType: "Event Description",
                }),
            });
            const data = await res.json();
            if (res.ok && data.text) setDescription(data.text);
            else alert(data.error || "Generation failed");
        } catch { alert("Failed to generate description"); }
        finally { setAiLoading(false); }
    }

    async function handleGenerateTitle() {
        setAiTitleLoading(true);
        setTitleSuggestions([]);
        try {
            const dateInput = (document.querySelector('input[name="date"]') as HTMLInputElement | null)?.value || "";
            const res = await fetch("/api/content/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    eventName: titleRef.current?.value || "Cleanup Event",
                    location,
                    date: dateInput,
                    wasteTypes: [],
                    tone: "Inspiring",
                    contentType: "Event Title",
                }),
            });
            const data = await res.json();
            if (res.ok && Array.isArray(data.titles)) {
                setTitleSuggestions(data.titles.filter(Boolean).slice(0, 5));
            } else {
                alert(data.error || "Generation failed");
            }
        } catch {
            alert("Failed to generate title");
        } finally {
            setAiTitleLoading(false);
        }
    }

    const handleSubmit = (formData: FormData) => {
        formData.set("latitude", lat.toString());
        formData.set("longitude", lng.toString());
        formData.set("coverImage", coverImageUrl);
        if (!formData.get("location")) {
            formData.set("location", location);
        }

        startTransition(async () => {
            const result = await createEvent(formData);
            if (result?.error) {
                alert(result.error);
            } else if (result?.success) {
                alert(result.success);
                router.push(`/events/${result.eventId}`);
            }
        });
    };

    return (
        <div className="min-h-screen bg-gray-50 py-10">
            <div className="container mx-auto max-w-3xl px-4 lg:px-8">
                <Link
                    href="/events"
                    className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-6"
                >
                    <ArrowLeft size={16} /> Back to Events
                </Link>

                <div className="bg-white rounded-xl border border-gray-100 p-8">
                    <h1 className="text-2xl font-extrabold text-gray-900 mb-1">
                        Create a Cleanup Event
                    </h1>
                    <p className="text-gray-500 text-sm mb-8">
                        Organize a cleanup drive and rally your community.
                    </p>

                    <form action={handleSubmit} className="space-y-6">
                        {/* Title */}
                        <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                Event Title *
                            </label>
                            <div className="relative">
                                <FileText
                                    size={16}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                />
                                <input
                                    name="title"
                                    type="text"
                                    required
                                    ref={titleRef}
                                    placeholder="Beach Cleanup Drive 2026"
                                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                                />
                            </div>
                            <div className="flex items-center justify-end mt-2">
                                <button
                                    type="button"
                                    onClick={handleGenerateTitle}
                                    disabled={aiTitleLoading}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-indigo-100 text-indigo-700 hover:bg-indigo-200 transition-colors disabled:opacity-50"
                                >
                                    {aiTitleLoading ? (
                                        <Loader2 size={12} className="animate-spin" />
                                    ) : (
                                        <Sparkles size={12} />
                                    )}
                                    {aiTitleLoading ? "Generating…" : "Generate title with AI"}
                                </button>
                            </div>

                            {titleSuggestions.length > 0 && (
                                <div className="mt-3 bg-gray-50 border border-gray-200 rounded-xl p-3">
                                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                                        Suggestions
                                    </p>
                                    <div className="flex flex-col gap-2">
                                        {titleSuggestions.map((t) => (
                                            <button
                                                key={t}
                                                type="button"
                                                onClick={() => {
                                                    if (titleRef.current) titleRef.current.value = t;
                                                }}
                                                className="text-left px-3 py-2 rounded-lg bg-white border border-gray-200 hover:border-indigo-300 hover:bg-indigo-50 text-sm text-gray-800 transition-colors"
                                            >
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Description */}
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    Description *
                                </label>
                                <button
                                    type="button"
                                    onClick={handleGenerateDescription}
                                    disabled={aiLoading}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium bg-purple-100 text-purple-700 hover:bg-purple-200 transition-colors disabled:opacity-50"
                                >
                                    {aiLoading ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                                    {aiLoading ? "Generating…" : "Generate with AI"}
                                </button>
                            </div>
                            <textarea
                                name="description"
                                required
                                rows={4}
                                value={description}
                                onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setDescription(e.target.value)}
                                placeholder="Describe the event, what to bring, logistics..."
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-green-500 focus:border-green-500 resize-none"
                            />
                        </div>

                        {/* Date + Waste Goal */}
                        <div className="grid sm:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                    Date &amp; Time *
                                </label>
                                <div className="relative">
                                    <CalendarDays
                                        size={16}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                    />
                                    <input
                                        name="date"
                                        type="datetime-local"
                                        required
                                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                    Waste Goal (kg) *
                                </label>
                                <div className="relative">
                                    <Recycle
                                        size={16}
                                        className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                    />
                                    <input
                                        name="wasteGoalKg"
                                        type="number"
                                        step="0.1"
                                        min="1"
                                        required
                                        placeholder="100"
                                        className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Location */}
                        <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                Location *
                            </label>
                            <div className="relative mb-3">
                                <MapPin
                                    size={16}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                                />
                                <input
                                    name="location"
                                    type="text"
                                    required
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    placeholder="Type a location or click on the map"
                                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-green-500 focus:border-green-500"
                                />
                                {isGeocoding ? (
                                    <Loader2
                                        size={16}
                                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 animate-spin"
                                    />
                                ) : null}
                            </div>
                            <input type="hidden" name="latitude" value={lat} />
                            <input type="hidden" name="longitude" value={lng} />
                            <EventMap
                                latitude={lat}
                                longitude={lng}
                                title={titleRef.current?.value || "New Event"}
                                location={location}
                                interactive
                                onLocationSelect={handleLocationSelect}
                                className="w-full min-h-[300px] h-[40vh] max-h-[420px] rounded-xl border border-gray-200"
                            />
                            <p className="text-xs text-gray-400 mt-2">
                                Type an address or click on the map to set the event location.
                                Lat: {lat.toFixed(4)}, Lng: {lng.toFixed(4)}
                            </p>
                        </div>

                        {/* Cover Image Upload */}
                        <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                Cover Image
                            </label>
                            <ImageUpload
                                onUpload={(url) => setCoverImageUrl(url)}
                            />
                        </div>

                        {/* Submit */}
                        <button
                            type="submit"
                            disabled={isPending}
                            className="w-full flex items-center justify-center gap-2 py-3 px-4 bg-green-600 text-white font-medium rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50"
                        >
                            {isPending ? (
                                <Loader2 size={18} className="animate-spin" />
                            ) : (
                                <Save size={18} />
                            )}
                            {isPending ? "Creating..." : "Create Event"}
                        </button>
                    </form>
                </div>
            </div>
        </div>
    );
}
