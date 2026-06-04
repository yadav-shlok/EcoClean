"use client";

import {
    useEffect,
    useRef,
    useState,
    type ChangeEvent,
    type FormEvent,
    type RefObject,
} from "react";
import { Camera, Loader2, Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import Card from "@/components/ui/Card";
import Button from "@/components/ui/Button";
import { submitWasteReport } from "@/app/actions/waste";

type DetectionResult = {
    types: string[];
    confidence: Record<string, number>;
    estimatedWeightKg?: number | null;
    source: string;
    totalObjects?: number;
    processingTimeMs?: number;
};

type CleanupComparison = {
    cleanupPercentage: number;
    reason: string;
    source: string;
};

type UserEvent = {
    id: string;
    title: string;
    date: string;
};

export default function WasteReportForm() {
    const beforeRef = useRef<HTMLInputElement>(null);
    const afterRef = useRef<HTMLInputElement>(null);

    const [beforePreview, setBeforePreview] = useState<string | null>(null);
    const [afterPreview, setAfterPreview] = useState<string | null>(null);
    const [beforeBase64, setBeforeBase64] = useState<string | null>(null);
    const [afterBase64, setAfterBase64] = useState<string | null>(null);

    const [beforeDetection, setBeforeDetection] = useState<DetectionResult | null>(null);
    const [afterDetection, setAfterDetection] = useState<DetectionResult | null>(null);
    const [cleanupResult, setCleanupResult] = useState<CleanupComparison | null>(null);

    const [isDetectingBefore, setIsDetectingBefore] = useState(false);
    const [isComparing, setIsComparing] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const [events, setEvents] = useState<UserEvent[]>([]);
    const [loadingEvents, setLoadingEvents] = useState(true);
    const [selectedEventId, setSelectedEventId] = useState("");
    const [weightKg, setWeightKg] = useState("");
    const [formError, setFormError] = useState<string | null>(null);

    useEffect(() => {
        async function fetchEvents() {
            try {
                const res = await fetch("/api/user/events");
                if (!res.ok) return;
                const data = (await res.json()) as { events?: UserEvent[] };
                setEvents(data.events ?? []);
            } finally {
                setLoadingEvents(false);
            }
        }
        fetchEvents();
    }, []);

    async function toBase64(file: File) {
        return new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.onerror = reject;
            reader.readAsDataURL(file);
        });
    }

    async function runDetection(base64: string, setLoading: (v: boolean) => void) {
        setLoading(true);
        try {
            const res = await fetch("/api/waste/detect", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ image: base64 }),
            });
            if (!res.ok) throw new Error("Detection failed");
            return (await res.json()) as DetectionResult;
        } catch {
            toast.error("Failed to run waste detection");
            return null;
        } finally {
            setLoading(false);
        }
    }

    async function handleBeforeUpload(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            toast.error("Please upload an image file");
            return;
        }

        setBeforePreview(URL.createObjectURL(file));
        setCleanupResult(null);
        const base64 = await toBase64(file);
        setBeforeBase64(base64);
        const detection = await runDetection(base64, setIsDetectingBefore);
        if (!detection) return;
        setBeforeDetection(detection);
        if (detection.estimatedWeightKg && !weightKg) {
            setWeightKg(String(detection.estimatedWeightKg));
        }
    }

    async function handleAfterUpload(e: ChangeEvent<HTMLInputElement>) {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            toast.error("Please upload an image file");
            return;
        }

        setAfterPreview(URL.createObjectURL(file));
        const base64 = await toBase64(file);
        setAfterBase64(base64);

        const detection = await runDetection(base64, () => undefined);
        if (detection) {
            setAfterDetection(detection);
        }

        if (!beforeBase64) return;

        setIsComparing(true);
        try {
            const res = await fetch("/api/waste/compare-cleanup", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    beforeImage: beforeBase64,
                    afterImage: base64,
                    beforeEstimatedWeightKg: beforeDetection?.estimatedWeightKg ?? 0,
                    afterEstimatedWeightKg: detection?.estimatedWeightKg ?? 0,
                }),
            });
            if (!res.ok) throw new Error("comparison failed");
            const comparison = (await res.json()) as CleanupComparison;
            setCleanupResult(comparison);
        } catch {
            toast.error("Could not compare before/after images");
        } finally {
            setIsComparing(false);
        }
    }

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        setFormError(null);

        if (!beforeBase64 || !afterBase64) {
            setFormError("Please upload both before and after images");
            return;
        }
        if (!selectedEventId || !weightKg || Number(weightKg) <= 0) {
            setFormError("Please complete all required fields");
            return;
        }

        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append("eventId", selectedEventId);
            fd.append("beforeImage", beforePreview || "");
            fd.append("afterImage", afterPreview || "");
            fd.append("imageBase64", beforeBase64);
            fd.append("weightKg", weightKg);
            fd.append("detectedTypes", JSON.stringify(beforeDetection?.types ?? []));
            if (cleanupResult) {
                fd.append("cleanupPercentage", String(cleanupResult.cleanupPercentage));
            }

            const res = await submitWasteReport(fd);
            if (res.error) {
                setFormError(res.error);
                toast.error(res.error);
                return;
            }

            toast.success("Waste report submitted with before & after evidence");
            setBeforePreview(null);
            setAfterPreview(null);
            setBeforeBase64(null);
            setAfterBase64(null);
            setBeforeDetection(null);
            setAfterDetection(null);
            setCleanupResult(null);
            setWeightKg("");
            setSelectedEventId("");
            if (beforeRef.current) beforeRef.current.value = "";
            if (afterRef.current) afterRef.current.value = "";
        } finally {
            setSubmitting(false);
        }
    }

    const canSubmit =
        Boolean(beforeBase64 && afterBase64 && selectedEventId && Number(weightKg) > 0) &&
        !submitting;

    return (
        <form onSubmit={onSubmit} className="mx-auto max-w-4xl space-y-6">
            <Card>
                <h3 className="text-base font-semibold text-gray-900">Before & After Evidence</h3>
                <p className="mt-1 text-sm text-gray-500">
                    Upload both images to generate detection summary and cleaned area percentage.
                </p>
                <div className="mt-4 grid gap-4 md:grid-cols-2">
                    <UploadPanel
                        title="📷 Before Image"
                        preview={beforePreview}
                        inputRef={beforeRef}
                        onChange={handleBeforeUpload}
                    />
                    <UploadPanel
                        title="📸 After Image"
                        preview={afterPreview}
                        inputRef={afterRef}
                        onChange={handleAfterUpload}
                    />
                </div>
                {(!beforeBase64 || !afterBase64) && (
                    <p className="mt-3 text-sm font-medium text-amber-700">
                        Please upload both before and after images
                    </p>
                )}
            </Card>

            <Card>
                <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-emerald-600" />
                    <h3 className="text-base font-semibold text-gray-900">Detection Summary</h3>
                </div>
                {isDetectingBefore ? (
                    <div className="mt-4 flex items-center gap-2 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Analyzing before image...
                    </div>
                ) : beforeDetection ? (
                    <div className="mt-4 space-y-3">
                        <div className="flex flex-wrap gap-2">
                            {beforeDetection.types.map((type) => (
                                <span
                                    key={type}
                                    className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700"
                                >
                                    {type} {Math.round((beforeDetection.confidence[type] ?? 0) * 100)}%
                                </span>
                            ))}
                        </div>
                        <div className="grid gap-2 text-sm text-gray-600 md:grid-cols-3">
                            <p>Total detected: {beforeDetection.totalObjects ?? beforeDetection.types.length}</p>
                            <p>Estimated weight: {beforeDetection.estimatedWeightKg ?? 0} kg</p>
                            <p>Processing: {beforeDetection.processingTimeMs ?? 0} ms</p>
                        </div>
                    </div>
                ) : (
                    <p className="mt-3 text-sm text-gray-500">
                        Detection summary appears after uploading the before image.
                    </p>
                )}
            </Card>

            <Card>
                <h3 className="text-base font-semibold text-gray-900">Area Cleaned Comparison</h3>
                {isComparing ? (
                    <div className="mt-3 flex items-center gap-2 text-sm text-gray-500">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Comparing before and after images...
                    </div>
                ) : cleanupResult ? (
                    <div className="mt-3 rounded-xl border border-green-200 bg-green-50 p-4">
                        <p className="text-2xl font-bold text-green-700">
                            {cleanupResult.cleanupPercentage}% cleaned
                        </p>
                        <p className="mt-1 text-sm text-green-700">{cleanupResult.reason}</p>
                    </div>
                ) : (
                    <p className="mt-3 text-sm text-gray-500">
                        Upload the after image to calculate cleaned area percentage.
                    </p>
                )}
            </Card>

            <Card>
                <div className="grid gap-4 md:grid-cols-2">
                    <div>
                        <label className="mb-1.5 block text-sm font-medium text-gray-700">
                            Cleanup Event
                        </label>
                        {loadingEvents ? (
                            <p className="text-sm text-gray-400">Loading events...</p>
                        ) : (
                            <select
                                value={selectedEventId}
                                onChange={(e) => setSelectedEventId(e.target.value)}
                                className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                            >
                                <option value="">Select event...</option>
                                {events.map((event) => (
                                    <option key={event.id} value={event.id}>
                                        {event.title}
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>
                    <div>
                        <label className="mb-1.5 block text-sm font-medium text-gray-700">
                            Weight Collected (kg)
                        </label>
                        <input
                            type="number"
                            step="0.1"
                            min="0.1"
                            value={weightKg}
                            onChange={(e) => setWeightKg(e.target.value)}
                            className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm"
                            placeholder="e.g. 4.5"
                        />
                    </div>
                </div>
            </Card>

            {formError && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                    {formError}
                </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={!canSubmit} loading={submitting}>
                Submit Waste Report for Review
            </Button>
        </form>
    );
}

function UploadPanel({
    title,
    preview,
    inputRef,
    onChange,
}: {
    title: string;
    preview: string | null;
    inputRef: RefObject<HTMLInputElement>;
    onChange: (e: ChangeEvent<HTMLInputElement>) => void;
}) {
    return (
        <div className="rounded-xl border border-dashed border-gray-300 p-4">
            <p className="mb-2 text-sm font-semibold text-gray-700">{title}</p>
            {preview ? (
                <img src={preview} alt={title} className="h-48 w-full rounded-lg object-cover" />
            ) : (
                <div className="flex h-48 items-center justify-center rounded-lg bg-gray-50 text-sm text-gray-400">
                    <div className="flex items-center gap-2">
                        <Camera className="h-4 w-4" />
                        No image selected
                    </div>
                </div>
            )}
            <input
                ref={inputRef}
                type="file"
                accept="image/*"
                onChange={onChange}
                className="mt-3 block w-full text-sm text-gray-600 file:mr-3 file:rounded-md file:border-0 file:bg-emerald-600 file:px-3 file:py-2 file:text-white"
            />
        </div>
    );
}
