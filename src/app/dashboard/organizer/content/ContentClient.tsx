"use client";

import { useState, useEffect } from "react";
import html2canvas from "html2canvas";
import toast from "react-hot-toast";
import {
    Sparkles,
    Copy,
    Check,
    RefreshCw,
    Loader2,
    FileText,
    MapPin,
    CalendarDays,
    Trash2,
    Clock,
    ChevronDown,
    ImageIcon,
    Download,
    MessageCircle,
    Mail,
} from "lucide-react";

/* ─── Constants ─── */

const WASTE_OPTIONS = [
    "Plastic",
    "Glass",
    "Metal",
    "Organic",
    "E-Waste",
    "Hazardous",
    "Paper",
    "Textile",
];

const TONE_OPTIONS = [
    { value: "Professional", label: "Professional", emoji: "💼" },
    { value: "Casual", label: "Casual", emoji: "😊" },
    { value: "Inspiring", label: "Inspiring", emoji: "✨" },
    { value: "Urgent", label: "Urgent", emoji: "🚨" },
];

const CONTENT_TYPES = [
    { value: "Social Media Post", label: "Social Media Post", emoji: "📱" },
    { value: "Event Description", label: "Event Description", emoji: "📝" },
    { value: "Awareness Poster Text", label: "Awareness Poster Text", emoji: "📢" },
];

const POSTER_THEMES = [
    {
        name: "Eco Green",
        icon: "🌿",
        primary: "#2D6A4F",
        accent: "#74C69D",
        background: "#F0FFF4",
    },
    {
        name: "Ocean Blue",
        icon: "🌊",
        primary: "#1A6B8A",
        accent: "#56CFE1",
        background: "#E0F7FA",
    },
    {
        name: "Sunset Orange",
        icon: "🌅",
        primary: "#E85D04",
        accent: "#FFBA08",
        background: "#FFF3E0",
    },
    {
        name: "Dark Earth",
        icon: "🌑",
        primary: "#3D2B1F",
        accent: "#A0522D",
        background: "#1C1C1C",
    },
    {
        name: "Blossom Pink",
        icon: "🌸",
        primary: "#C9184A",
        accent: "#FF85A1",
        background: "#FFF0F3",
    },
    {
        name: "Clean Minimal",
        icon: "⬜",
        primary: "#111827",
        accent: "#6366F1",
        background: "#FFFFFF",
    },
];

const HISTORY_KEY = "ecoclean_content_history";
const MAX_HISTORY = 5;

interface HistoryItem {
    id: string;
    contentType: string;
    tone: string;
    eventName: string;
    text: string;
    createdAt: string;
}

interface InitialEventData {
    title: string;
    location: string;
    date: string;
    description: string;
}

/* ─── Main Component ─── */

export default function ContentClient({
    initialEvent,
}: {
    initialEvent?: InitialEventData | null;
}) {
    const [eventName, setEventName] = useState("");
    const [location, setLocation] = useState("");
    const [date, setDate] = useState("");
    const [wasteTypes, setWasteTypes] = useState<string[]>([]);
    const [tone, setTone] = useState("Professional");
    const [contentType, setContentType] = useState("Social Media Post");
    const [output, setOutput] = useState("");
    const [loading, setLoading] = useState(false);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState("");
    const [history, setHistory] = useState<HistoryItem[]>([]);
    const [showHistory, setShowHistory] = useState(false);
    const [activeTab, setActiveTab] = useState<"content" | "poster">("content");

    const [posterTitle, setPosterTitle] = useState(initialEvent?.title || "");
    const [posterDateTime, setPosterDateTime] = useState(
        initialEvent?.date ? new Date(initialEvent.date).toISOString().slice(0, 16) : ""
    );
    const [posterLocation, setPosterLocation] = useState(initialEvent?.location || "");
    const [posterDescription, setPosterDescription] = useState(
        (initialEvent?.description || "").slice(0, 100)
    );
    const [posterTheme, setPosterTheme] = useState("Eco Green");
    const [posterImageUrl, setPosterImageUrl] = useState("");
    const [posterFallbackHtml, setPosterFallbackHtml] = useState("");
    const [posterLoading, setPosterLoading] = useState(false);
    const selectedPosterTheme = POSTER_THEMES.find((theme) => theme.name === posterTheme) || POSTER_THEMES[0];

    // Load history from localStorage
    useEffect(() => {
        try {
            const stored = localStorage.getItem(HISTORY_KEY);
            if (stored) setHistory(JSON.parse(stored));
        } catch { }
    }, []);

    useEffect(() => {
        if (!initialEvent) return;
        setEventName((prev) => prev || initialEvent.title || "");
        setLocation((prev) => prev || initialEvent.location || "");
        setDate((prev) => prev || initialEvent.date.slice(0, 10) || "");
    }, [initialEvent]);

    function saveToHistory(text: string) {
        const item: HistoryItem = {
            id: Date.now().toString(),
            contentType,
            tone,
            eventName,
            text,
            createdAt: new Date().toISOString(),
        };
        const updated = [item, ...history].slice(0, MAX_HISTORY);
        setHistory(updated);
        localStorage.setItem(HISTORY_KEY, JSON.stringify(updated));
    }

    function clearHistory() {
        setHistory([]);
        localStorage.removeItem(HISTORY_KEY);
    }

    function toggleWasteType(type: string) {
        setWasteTypes((prev) =>
            prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type]
        );
    }

    async function handleGenerate() {
        if (!eventName.trim()) {
            setError("Event name is required");
            return;
        }

        setLoading(true);
        setError("");
        setOutput("");

        try {
            const res = await fetch("/api/content/generate", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    eventName,
                    location,
                    date,
                    wasteTypes,
                    tone,
                    contentType,
                }),
            });

            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Generation failed");

            setOutput(data.text);
            saveToHistory(data.text);
        } catch (err: unknown) {
            setError(err instanceof Error ? err.message : "Something went wrong");
        } finally {
            setLoading(false);
        }
    }

    async function handleCopy() {
        await navigator.clipboard.writeText(output);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    }

    function loadHistoryItem(item: HistoryItem) {
        setOutput(item.text);
        setEventName(item.eventName);
        setContentType(item.contentType);
        setTone(item.tone);
        setShowHistory(false);
    }

    async function handleGeneratePoster() {
        if (!posterTitle.trim() || !posterDateTime || !posterLocation.trim()) {
            toast.error("Title, date/time, and location are required");
            return;
        }
        setPosterLoading(true);
        setPosterImageUrl("");
        setPosterFallbackHtml("");
        try {
            const res = await fetch("/api/content/generate-poster", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    title: posterTitle,
                    dateTime: posterDateTime,
                    location: posterLocation,
                    shortDescription: posterDescription.slice(0, 100),
                    theme: posterTheme,
                    themePalette: {
                        primary: selectedPosterTheme.primary,
                        accent: selectedPosterTheme.accent,
                        background: selectedPosterTheme.background,
                    },
                }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || "Poster generation failed");

            if (data.imageUrl) {
                setPosterImageUrl(data.imageUrl);
                toast.success(`Poster generated${data.model ? ` with ${data.model}` : ""}`);
                return;
            }

            if (data.fallbackHtml) {
                setPosterFallbackHtml(data.fallbackHtml);
                toast.error(data.fallbackReason || "AI image generation failed. HTML poster fallback created.");
                return;
            }

            throw new Error("Poster generation failed. No image or fallback returned.");
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : "Failed to generate poster");
        } finally {
            setPosterLoading(false);
        }
    }

    async function handleDownloadPoster() {
        if (!posterImageUrl && !posterFallbackHtml) return;
        try {
            let blob: Blob;

            if (posterFallbackHtml) {
                const root = document.createElement("div");
                root.style.position = "fixed";
                root.style.left = "-9999px";
                root.style.top = "0";
                root.style.width = "1080px";
                root.style.height = "1080px";
                root.innerHTML = posterFallbackHtml;
                document.body.appendChild(root);

                let canvas: HTMLCanvasElement;
                try {
                    canvas = await html2canvas(root.firstElementChild as HTMLElement, {
                        backgroundColor: null,
                        scale: 1,
                        useCORS: true,
                    });
                } finally {
                    root.remove();
                }

                blob = await new Promise<Blob>((resolve, reject) => {
                    canvas.toBlob((nextBlob) => {
                        if (nextBlob) resolve(nextBlob);
                        else reject(new Error("Failed to render poster image"));
                    }, "image/png");
                });
            } else {
                const res = await fetch(posterImageUrl);
                blob = await res.blob();
            }

            const objectUrl = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = objectUrl;
            a.download = `${posterTitle || "event-poster"}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            URL.revokeObjectURL(objectUrl);
        } catch {
            toast.error("Failed to download poster");
        }
    }

    return (
        <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-gray-200 p-2 inline-flex gap-2">
                <button
                    type="button"
                    onClick={() => setActiveTab("content")}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${activeTab === "content" ? "bg-purple-600 text-white" : "text-gray-600 hover:bg-gray-100"
                        }`}
                >
                    Generate Content
                </button>
                <button
                    type="button"
                    onClick={() => setActiveTab("poster")}
                    className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${activeTab === "poster" ? "bg-purple-600 text-white" : "text-gray-600 hover:bg-gray-100"
                        }`}
                >
                    Generate Event Poster
                </button>
            </div>

            {activeTab === "poster" ? (
                <div className="grid lg:grid-cols-2 gap-6">
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-4">
                        <h2 className="font-bold text-gray-900 flex items-center gap-2">
                            <ImageIcon size={18} className="text-purple-600" />
                            Generate Event Poster
                        </h2>
                        <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                Event Title
                            </label>
                            <input
                                value={posterTitle}
                                onChange={(e) => setPosterTitle(e.target.value)}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500"
                                placeholder="Beach Cleanup Drive"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                Date & Time
                            </label>
                            <input
                                type="datetime-local"
                                value={posterDateTime}
                                onChange={(e) => setPosterDateTime(e.target.value)}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                Location
                            </label>
                            <input
                                value={posterLocation}
                                onChange={(e) => setPosterLocation(e.target.value)}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500"
                                placeholder="Juhu Beach, Mumbai"
                            />
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                Short Description (max 100 chars)
                            </label>
                            <textarea
                                value={posterDescription}
                                maxLength={100}
                                onChange={(e) => setPosterDescription(e.target.value.slice(0, 100))}
                                className="w-full px-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500 resize-none"
                                rows={3}
                                placeholder="Join us for a community cleanup drive."
                            />
                            <p className="text-[11px] text-gray-400 mt-1">{posterDescription.length}/100</p>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                Theme / Color Mood
                            </label>
                            <div className="grid sm:grid-cols-2 gap-2">
                                {POSTER_THEMES.map((theme) => (
                                    <button
                                        key={theme.name}
                                        type="button"
                                        onClick={() => setPosterTheme(theme.name)}
                                        className={`flex items-center gap-3 rounded-xl border p-3 text-left transition-all ${posterTheme === theme.name
                                            ? "border-purple-400 bg-purple-50 shadow-sm"
                                            : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50"
                                            }`}
                                    >
                                        <span className="text-lg" aria-hidden="true">{theme.icon}</span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block text-sm font-semibold text-gray-800">{theme.name}</span>
                                            <span className="mt-1 flex gap-1.5">
                                                {[theme.primary, theme.accent, theme.background].map((color) => (
                                                    <span
                                                        key={color}
                                                        className="h-4 w-4 rounded-full border border-gray-200"
                                                        style={{ backgroundColor: color }}
                                                        title={color}
                                                    />
                                                ))}
                                            </span>
                                        </span>
                                    </button>
                                ))}
                            </div>
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={handleGeneratePoster}
                                disabled={posterLoading}
                                className="flex-1 flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl font-bold text-sm disabled:opacity-50"
                            >
                                {posterLoading ? (
                                    <>
                                        <Loader2 size={16} className="animate-spin" />
                                        Generating your poster…
                                    </>
                                ) : (
                                    <>
                                        <Sparkles size={16} />
                                        Generate Poster
                                    </>
                                )}
                            </button>
                            <button
                                type="button"
                                onClick={handleGeneratePoster}
                                disabled={posterLoading}
                                className="px-4 py-3 rounded-xl text-sm font-medium border border-gray-200 bg-white hover:bg-gray-50 disabled:opacity-50"
                            >
                                Regenerate
                            </button>
                        </div>
                    </div>
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm min-h-[420px]">
                        <h2 className="font-bold text-gray-900 mb-4">Generated Poster</h2>
                        {posterLoading ? (
                            <div className="h-[360px] rounded-xl bg-gray-50 border border-gray-100 flex flex-col items-center justify-center text-gray-400">
                                <Loader2 size={28} className="animate-spin mb-2" />
                                <p className="text-sm">Generating your poster…</p>
                            </div>
                        ) : posterImageUrl || posterFallbackHtml ? (
                            <div className="space-y-4">
                                {posterImageUrl ? (
                                    <img
                                        src={posterImageUrl}
                                        alt="Generated event poster"
                                        className="w-full rounded-xl border border-gray-200 object-cover"
                                    />
                                ) : (
                                    <div className="overflow-hidden rounded-xl border border-gray-200 bg-gray-100">
                                        <div
                                            className="origin-top-left scale-[0.33]"
                                            style={{ width: 1080, height: 1080, marginBottom: -724 }}
                                            dangerouslySetInnerHTML={{ __html: posterFallbackHtml }}
                                        />
                                    </div>
                                )}
                                <button
                                    type="button"
                                    onClick={handleDownloadPoster}
                                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-green-600 text-white text-sm font-medium hover:bg-green-700"
                                >
                                    <Download size={15} />
                                    Download Poster
                                </button>
                            </div>
                        ) : (
                            <div className="h-[360px] rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-center text-gray-400 text-sm">
                                Fill poster details and click Generate Poster.
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="grid lg:grid-cols-2 gap-6">
            {/* Left — Form */}
            <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                    <h2 className="font-bold text-gray-900 mb-4">Event Details</h2>

                    {/* Event Name */}
                    <div className="mb-4">
                        <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                            Event Name *
                        </label>
                        <div className="relative">
                            <FileText size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                value={eventName}
                                onChange={(e) => setEventName(e.target.value)}
                                placeholder="Beach Cleanup Drive 2026"
                                className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500"
                            />
                        </div>
                    </div>

                    {/* Location + Date */}
                    <div className="grid grid-cols-2 gap-4 mb-4">
                        <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                Location
                            </label>
                            <div className="relative">
                                <MapPin size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    value={location}
                                    onChange={(e) => setLocation(e.target.value)}
                                    placeholder="Mumbai Beach"
                                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500"
                                />
                            </div>
                        </div>
                        <div>
                            <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                                Date
                            </label>
                            <div className="relative">
                                <CalendarDays size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="date"
                                    value={date}
                                    onChange={(e) => setDate(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-purple-500 focus:border-purple-500"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Waste Types */}
                    <div className="mb-4">
                        <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                            Target Waste Types
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {WASTE_OPTIONS.map((type) => (
                                <button
                                    key={type}
                                    type="button"
                                    onClick={() => toggleWasteType(type)}
                                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all border ${wasteTypes.includes(type)
                                            ? "bg-purple-100 text-purple-700 border-purple-300"
                                            : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                                        }`}
                                >
                                    {type}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Tone */}
                    <div className="mb-4">
                        <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                            Tone
                        </label>
                        <div className="grid grid-cols-4 gap-2">
                            {TONE_OPTIONS.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setTone(opt.value)}
                                    className={`px-3 py-2 rounded-lg text-xs font-medium transition-all border text-center ${tone === opt.value
                                            ? "bg-purple-600 text-white border-purple-600 shadow-lg shadow-purple-200"
                                            : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                                        }`}
                                >
                                    {opt.emoji} {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Content Type */}
                    <div className="mb-6">
                        <label className="block text-xs font-medium text-gray-500 uppercase tracking-wider mb-1.5">
                            Content Type
                        </label>
                        <div className="grid grid-cols-3 gap-2">
                            {CONTENT_TYPES.map((opt) => (
                                <button
                                    key={opt.value}
                                    type="button"
                                    onClick={() => setContentType(opt.value)}
                                    className={`px-3 py-2.5 rounded-lg text-xs font-medium transition-all border text-center ${contentType === opt.value
                                            ? "bg-purple-600 text-white border-purple-600 shadow-lg shadow-purple-200"
                                            : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                                        }`}
                                >
                                    {opt.emoji}
                                    <br />
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Generate Button */}
                    <button
                        onClick={handleGenerate}
                        disabled={loading}
                        className="w-full flex items-center justify-center gap-2 py-3 bg-gradient-to-r from-purple-600 to-indigo-600 text-white rounded-xl font-bold text-sm hover:from-purple-700 hover:to-indigo-700 transition-all shadow-lg shadow-purple-200 disabled:opacity-50"
                    >
                        {loading ? (
                            <>
                                <Loader2 size={18} className="animate-spin" />
                                Generating…
                            </>
                        ) : (
                            <>
                                <Sparkles size={18} />
                                Generate Content
                            </>
                        )}
                    </button>

                    {error && (
                        <p className="text-sm text-red-600 font-medium mt-3">{error}</p>
                    )}
                </div>
            </div>

            {/* Right — Output + History */}
            <div className="space-y-6">
                {/* Output */}
                <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm min-h-[320px]">
                    <div className="flex items-center justify-between mb-4">
                        <h2 className="font-bold text-gray-900">Generated Content</h2>
                        {output && (
                            <div className="flex gap-2 flex-wrap justify-end">
                                <button
                                    onClick={handleCopy}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition-colors"
                                >
                                    {copied ? <Check size={14} className="text-green-500" /> : <Copy size={14} />}
                                    {copied ? "Copied!" : "Copy"}
                                </button>
                                <button
                                    onClick={handleGenerate}
                                    disabled={loading}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-purple-100 text-purple-700 hover:bg-purple-200 transition-colors disabled:opacity-50"
                                >
                                    <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
                                    Regenerate
                                </button>
                                <a
                                    href={`https://wa.me/?text=${encodeURIComponent(output)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-green-100 text-green-700 hover:bg-green-200 transition-colors"
                                >
                                    <MessageCircle size={14} />
                                    Share on WhatsApp
                                </a>
                                <a
                                    href={`mailto:?subject=EcoClean%20Event%20Announcement&body=${encodeURIComponent(output)}`}
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-100 text-indigo-700 hover:bg-indigo-200 transition-colors"
                                >
                                    <Mail size={14} />
                                    Share via Email
                                </a>
                            </div>
                        )}
                    </div>

                    {output ? (
                        <div className="bg-gray-50 rounded-xl p-5 border border-gray-100">
                            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{output}</p>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-60 text-center">
                            <Sparkles size={40} className="text-gray-200 mb-3" />
                            <p className="text-sm text-gray-400">
                                Fill in the event details and click <strong>Generate</strong> to create content
                            </p>
                        </div>
                    )}
                </div>

                {/* History */}
                <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm">
                    <button
                        onClick={() => setShowHistory(!showHistory)}
                        className="w-full flex items-center justify-between"
                    >
                        <h2 className="font-bold text-gray-900 flex items-center gap-2">
                            <Clock size={18} className="text-gray-400" />
                            Recent Generations ({history.length})
                        </h2>
                        <ChevronDown
                            size={18}
                            className={`text-gray-400 transition-transform ${showHistory ? "rotate-180" : ""}`}
                        />
                    </button>

                    {showHistory && (
                        <div className="mt-4 space-y-3">
                            {history.length === 0 ? (
                                <p className="text-sm text-gray-400 text-center py-4">No history yet</p>
                            ) : (
                                <>
                                    {history.map((item) => (
                                        <button
                                            key={item.id}
                                            onClick={() => loadHistoryItem(item)}
                                            className="w-full text-left bg-gray-50 rounded-xl p-4 border border-gray-100 hover:border-purple-200 hover:bg-purple-50/50 transition-all"
                                        >
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className="text-xs font-bold text-purple-600">{item.contentType}</span>
                                                <span className="text-xs text-gray-400">•</span>
                                                <span className="text-xs text-gray-500">{item.tone}</span>
                                                <span className="text-xs text-gray-400 ml-auto">
                                                    {new Date(item.createdAt).toLocaleTimeString([], {
                                                        hour: "2-digit",
                                                        minute: "2-digit",
                                                    })}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-600 font-medium truncate">{item.eventName}</p>
                                            <p className="text-xs text-gray-400 line-clamp-2 mt-1">{item.text}</p>
                                        </button>
                                    ))}
                                    <button
                                        onClick={clearHistory}
                                        className="w-full flex items-center justify-center gap-1.5 text-xs text-red-500 hover:text-red-600 py-2"
                                    >
                                        <Trash2 size={12} /> Clear History
                                    </button>
                                </>
                            )}
                        </div>
                    )}
                </div>
            </div>
                </div>
            )}
        </div>
    );
}
