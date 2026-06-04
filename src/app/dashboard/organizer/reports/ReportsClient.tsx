"use client";

import { useMemo, useState } from "react";
import { format } from "date-fns";
import { AlertTriangle, CheckCircle2, Search } from "lucide-react";
import toast from "react-hot-toast";

type Report = {
    id: string;
    createdAt: string;
    imageUrl: string;
    user: { id: string; name: string | null; email: string | null; image: string | null };
    event: {
        id: string;
        title: string;
        date: string;
        location: string;
        wasteGoalKg: number;
        organizerName: string | null;
    };
    wasteTypes: string[];
    estimatedWeightKg: number | null;
    confidence: Record<string, number> | null;
    impactScore: number | null;
    summary: string | null;
    needsReview: boolean;
    isValid: boolean;
    isSuspicious: boolean;
    suspiciousReasons: string[];
    beforeImage: string | null;
    afterImage: string | null;
    imagesApproved: boolean;
};

export default function ReportsClient({
    initialReports,
    events,
}: {
    initialReports: Report[];
    events: { id: string; title: string }[];
}) {
    const [reports, setReports] = useState<Report[]>(initialReports);
    const [q, setQ] = useState("");
    const [eventId, setEventId] = useState("");
    const [statusFilter, setStatusFilter] = useState<"all" | "pending" | "approved" | "flagged">(
        "all"
    );
    const [from, setFrom] = useState("");
    const [to, setTo] = useState("");
    const [waste, setWaste] = useState("");
    const [actingId, setActingId] = useState<string | null>(null);

    const wasteOptions = useMemo(() => {
        const set = new Set<string>();
        reports.forEach((r) => r.wasteTypes.forEach((t) => set.add(t)));
        return Array.from(set).sort();
    }, [reports]);

    const filtered = useMemo(() => {
        return reports.filter((r) => {
            if (eventId && r.event.id !== eventId) return false;
            if (statusFilter === "pending" && r.isValid) return false;
            if (statusFilter === "approved" && !r.isValid) return false;
            if (statusFilter === "flagged" && !r.isSuspicious) return false;
            if (q) {
                const s = `${r.event.title} ${r.event.location} ${r.summary || ""} ${r.user.name || ""} ${r.user.email || ""}`.toLowerCase();
                if (!s.includes(q.toLowerCase())) return false;
            }
            if (waste && !r.wasteTypes.map((t) => t.toLowerCase()).includes(waste.toLowerCase())) return false;
            const created = new Date(r.createdAt).getTime();
            if (from) {
                const f = new Date(from).getTime();
                if (created < f) return false;
            }
            if (to) {
                const t = new Date(to);
                t.setHours(23, 59, 59, 999);
                if (created > t.getTime()) return false;
            }
            return true;
        });
    }, [reports, eventId, q, statusFilter, from, to, waste]);

    async function reviewReport(id: string, action: "approve" | "reject") {
        setActingId(id);
        try {
            const res = await fetch(`/api/reports/${id}/review`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ action }),
            });
            if (!res.ok) throw new Error("Failed review");

            setReports((prev) =>
                prev.map((report) =>
                    report.id !== id
                        ? report
                        : {
                              ...report,
                              isValid: action === "approve",
                              isSuspicious: action === "reject",
                              suspiciousReasons:
                                  action === "reject"
                                      ? ["Rejected by organizer"]
                                      : report.suspiciousReasons,
                              imagesApproved: action === "approve" ? true : report.imagesApproved,
                          }
                )
            );
            toast.success(action === "approve" ? "Report approved" : "Report rejected");
        } catch {
            toast.error("Failed to review report");
        } finally {
            setActingId(null);
        }
    }

    return (
        <div className="space-y-5">
            {/* Filters */}
            <div className="bg-white rounded-2xl border border-gray-100 p-4">
                <div className="grid md:grid-cols-4 gap-3">
                    <div className="md:col-span-2">
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Search
                        </label>
                        <div className="relative mt-1">
                            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                            <input
                                value={q}
                                onChange={(e) => setQ(e.target.value)}
                                className="w-full pl-9 pr-3 py-2.5 rounded-lg border border-gray-200 text-sm"
                                placeholder="Event name, location, summary…"
                            />
                        </div>
                    </div>
                    <div>
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Event
                        </label>
                        <select
                            value={eventId}
                            onChange={(e) => setEventId(e.target.value)}
                            className="w-full mt-1 px-3 py-2.5 rounded-lg border border-gray-200 text-sm bg-white"
                        >
                            <option value="">All events</option>
                            {events.map((e) => (
                                <option key={e.id} value={e.id}>
                                    {e.title}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Waste type
                        </label>
                        <select
                            value={waste}
                            onChange={(e) => setWaste(e.target.value)}
                            className="w-full mt-1 px-3 py-2.5 rounded-lg border border-gray-200 text-sm bg-white"
                        >
                            <option value="">All</option>
                            {wasteOptions.map((w) => (
                                <option key={w} value={w}>
                                    {w}
                                </option>
                            ))}
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                            Status
                        </label>
                        <select
                            value={statusFilter}
                            onChange={(e) =>
                                setStatusFilter(
                                    e.target.value as "all" | "pending" | "approved" | "flagged"
                                )
                            }
                            className="w-full mt-1 px-3 py-2.5 rounded-lg border border-gray-200 text-sm bg-white"
                        >
                            <option value="all">All</option>
                            <option value="pending">Pending review</option>
                            <option value="approved">Approved</option>
                            <option value="flagged">Flagged</option>
                        </select>
                    </div>
                    <div>
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                            From
                        </label>
                        <input
                            type="date"
                            value={from}
                            onChange={(e) => setFrom(e.target.value)}
                            className="w-full mt-1 px-3 py-2.5 rounded-lg border border-gray-200 text-sm"
                        />
                    </div>
                    <div>
                        <label className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                            To
                        </label>
                        <input
                            type="date"
                            value={to}
                            onChange={(e) => setTo(e.target.value)}
                            className="w-full mt-1 px-3 py-2.5 rounded-lg border border-gray-200 text-sm"
                        />
                    </div>
                </div>
            </div>

            {/* List */}
            {filtered.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-100 p-10 text-center text-sm text-gray-400">
                    No reports match your filters.
                </div>
            ) : (
                <div className="grid gap-4">
                    {filtered.map((r) => (
                        <div
                            key={r.id}
                            className="bg-white rounded-2xl border border-gray-100 p-5"
                        >
                            <div className="flex gap-4 items-start">
                                <img
                                    src={r.user.image || r.imageUrl}
                                    alt=""
                                    className="w-12 h-12 rounded-full object-cover border border-gray-100"
                                />
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                        <p className="font-semibold text-gray-900 truncate">
                                            {r.event.title}
                                        </p>
                                        {!r.isValid ? (
                                            <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                                <AlertTriangle size={12} /> pending review
                                            </span>
                                        ) : (
                                            <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-green-50 text-green-700 border border-green-200">
                                                <CheckCircle2 size={12} /> approved
                                            </span>
                                        )}
                                        {r.isSuspicious && (
                                            <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                                                suspicious
                                            </span>
                                        )}
                                        <span className="text-xs text-gray-400 ml-auto">
                                            {format(new Date(r.createdAt), "PPpp")}
                                        </span>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-1 truncate">
                                        {r.user.name || "Volunteer"} • {r.user.email || "No email"}
                                    </p>
                                    <p className="text-xs text-gray-500 mt-1 truncate">{r.event.location}</p>

                                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                                        <EvidenceImage
                                            title="Before"
                                            image={r.beforeImage}
                                            approved={r.imagesApproved}
                                        />
                                        <EvidenceImage
                                            title="After"
                                            image={r.afterImage}
                                            approved={r.imagesApproved}
                                        />
                                    </div>

                                    <div className="mt-3 flex flex-wrap gap-2">
                                        {r.wasteTypes.map((t) => (
                                            <span
                                                key={t}
                                                className="text-xs px-2.5 py-1 rounded-full bg-gray-100 text-gray-700"
                                            >
                                                {t}
                                            </span>
                                        ))}
                                        {r.estimatedWeightKg != null && (
                                            <span className="text-xs px-2.5 py-1 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                                                {r.estimatedWeightKg.toFixed(2)} kg
                                            </span>
                                        )}
                                        {r.impactScore != null && (
                                            <span className="text-xs px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                                                {Math.round(r.impactScore)}% area cleaned
                                            </span>
                                        )}
                                    </div>

                                    {r.isSuspicious && r.suspiciousReasons.length > 0 && (
                                        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                                            {r.suspiciousReasons.join(", ")}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {!r.isValid && (
                                <div className="mt-4 flex items-center justify-end gap-2">
                                    <button
                                        onClick={() => reviewReport(r.id, "reject")}
                                        disabled={actingId === r.id}
                                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium border border-red-200 text-red-700 hover:bg-red-50 disabled:opacity-60"
                                    >
                                        Reject
                                    </button>
                                    <button
                                        onClick={() => reviewReport(r.id, "approve")}
                                        disabled={actingId === r.id}
                                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-60"
                                    >
                                        {actingId === r.id ? "Processing..." : "Approve"}
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

function EvidenceImage({
    title,
    image,
    approved,
}: {
    title: string;
    image: string | null;
    approved: boolean;
}) {
    return (
        <div className="rounded-xl border border-gray-200 p-3">
            <p className="text-xs font-semibold text-gray-600">{title} evidence</p>
            {image ? (
                <img src={image} alt={title} className="mt-2 h-36 w-full rounded-lg object-cover" />
            ) : (
                <div className="mt-2 flex h-36 items-center justify-center rounded-lg border border-dashed border-gray-300 text-xs text-gray-400">
                    No image uploaded
                </div>
            )}
            {!approved && (
                <p className="mt-2 text-[11px] text-amber-700">Pending gallery approval</p>
            )}
        </div>
    );
}

