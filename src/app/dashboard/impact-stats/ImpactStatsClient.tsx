"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { addDays, addMonths, addYears, isAfter } from "date-fns";
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";
import { CalendarDays, Leaf, Recycle, Star, TrendingUp, Users } from "lucide-react";
import WasteBreakdownChart from "@/components/stats/WasteBreakdownChart";

type EventItem = {
    eventId: string;
    eventName: string;
    date: string;
    status: string;
    reportCount: number;
    totalImpactScore: number;
    totalWasteKg: number;
    categories: Record<string, number>;
};

const PERIODS = [
    { key: "week", label: "This Week" },
    { key: "month", label: "This Month" },
    { key: "year", label: "This Year" },
    { key: "all", label: "All Time" },
] as const;

const CATEGORY_COLORS: Record<string, string> = {
    plastic: "#ef4444",
    bags: "#3b82f6",
    food: "#eab308",
    metal: "#8b5cf6",
    glass: "#22c55e",
    foam: "#f97316",
    paper: "#ec4899",
};

type DashboardData = {
    totalWasteKg: number;
    totalImpactScore: number;
    totalEvents: number;
    categoryBreakdown: { name: string; count: number; percentage: number }[];
    wasteOverTime: { date: string; wasteKg: number }[];
    impactGrowth: { date: string; cumulativeImpactScore: number; dailyImpactScore: number }[];
    eventBreakdown: EventItem[];
};

export default function ImpactStatsClient() {
    const [period, setPeriod] = useState<(typeof PERIODS)[number]["key"]>("all");
    const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [dashboardData, setDashboardData] = useState<DashboardData | null>(null);

    useEffect(() => {
        let active = true;
        async function fetchStats() {
            try {
                const res = await fetch("/api/stats?dashboard=1", { cache: "no-store" });
                if (!res.ok) return;
                const data = (await res.json()) as DashboardData;
                if (active) setDashboardData(data);
            } finally {
                if (active) setLoading(false);
            }
        }
        fetchStats();
        const interval = setInterval(fetchStats, 20000);
        return () => {
            active = false;
            clearInterval(interval);
        };
    }, []);

    const filtered = useMemo(() => {
        if (!dashboardData) return null;
        if (period === "all") return dashboardData;
        const now = new Date();
        const cutoff =
            period === "week"
                ? addDays(now, -7)
                : period === "month"
                    ? addMonths(now, -1)
                    : addYears(now, -1);
        return {
            ...dashboardData,
            wasteOverTime: dashboardData.wasteOverTime.filter((item) =>
                isAfter(new Date(item.date), cutoff)
            ),
            impactGrowth: dashboardData.impactGrowth.filter((item) =>
                isAfter(new Date(item.date), cutoff)
            ),
            eventBreakdown: dashboardData.eventBreakdown.filter((item) =>
                isAfter(new Date(item.date), cutoff)
            ),
        };
    }, [dashboardData, period]);

    const displayData = useMemo(() => {
        if (!filtered) return null;
        if (!selectedEventId) return filtered;

        const selected = filtered.eventBreakdown.find((event) => event.eventId === selectedEventId);
        if (!selected) return filtered;

        const eventDate = selected.date.slice(0, 10);
        const selectedCounts: Record<string, number> = {
            "Plastic Bottles": selected.categories.plastic ?? 0,
            "Plastic Bags": selected.categories.bags ?? 0,
            "Food Wrappers": selected.categories.food ?? 0,
            "Metal Cans": selected.categories.metal ?? 0,
            "Glass Bottles": selected.categories.glass ?? 0,
            Foam: selected.categories.foam ?? 0,
            Paper: selected.categories.paper ?? 0,
        };
        const selectedTotal = Object.values(selectedCounts).reduce((sum, value) => sum + value, 0);
        return {
            ...filtered,
            categoryBreakdown: filtered.categoryBreakdown.map((category) => ({
                ...category,
                count: selectedCounts[category.name] ?? 0,
                percentage:
                    selectedTotal > 0
                        ? Number((((selectedCounts[category.name] ?? 0) / selectedTotal) * 100).toFixed(1))
                        : 0,
            })),
            wasteOverTime: filtered.wasteOverTime.filter((item) => item.date === eventDate),
            impactGrowth: filtered.impactGrowth.filter((item) => item.date === eventDate),
            eventBreakdown: [selected],
        };
    }, [filtered, selectedEventId]);

    const summary = useMemo(() => {
        const totalEvents = filtered?.eventBreakdown.length ?? 0;
        const totalWaste = filtered?.eventBreakdown.reduce((sum, item) => sum + item.totalWasteKg, 0) ?? 0;
        const totalImpactScore =
            filtered?.eventBreakdown.reduce((sum, item) => sum + item.totalImpactScore, 0) ?? 0;
        const reports = filtered?.eventBreakdown.reduce((sum, item) => sum + item.reportCount, 0) ?? 0;
        return {
            totalEvents,
            totalWaste: Math.round(totalWaste * 100) / 100,
            totalImpactScore: Math.round(totalImpactScore),
            reports,
        };
    }, [filtered]);

    const selectedEvent = useMemo(() => {
        if (!filtered || !selectedEventId) return null;
        return filtered.eventBreakdown.find((event) => event.eventId === selectedEventId) ?? null;
    }, [filtered, selectedEventId]);

    if (loading || !filtered || !displayData) {
        return (
            <div className="space-y-4 animate-pulse">
                <div className="h-10 w-64 rounded bg-gray-200" />
                <div className="grid sm:grid-cols-4 gap-4">
                    {Array.from({ length: 4 }).map((_, i) => (
                        <div key={i} className="h-24 rounded-xl bg-gray-200" />
                    ))}
                </div>
                <div className="h-72 rounded-xl bg-gray-200" />
                <div className="h-72 rounded-xl bg-gray-200" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Impact Stats</h1>
                <p className="text-sm text-gray-500 mt-1">
                    Track your waste contribution, impact score, and event-wise outcomes.
                </p>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 p-4 flex flex-wrap gap-2">
                {PERIODS.map((p) => (
                    <button
                        key={p.key}
                        onClick={() => setPeriod(p.key)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium ${period === p.key ? "bg-green-100 text-green-700" : "bg-gray-50 text-gray-600 hover:bg-gray-100"
                            }`}
                    >
                        {p.label}
                    </button>
                ))}
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <SummaryCard
                    icon={<Users size={18} className="text-indigo-600" />}
                    label="Total Events"
                    value={summary.totalEvents.toString()}
                />
                <SummaryCard
                    icon={<Recycle size={18} className="text-green-600" />}
                    label="Total Waste Collected"
                    value={`${summary.totalWaste.toFixed(1)} kg`}
                />
                <SummaryCard
                    icon={<TrendingUp size={18} className="text-amber-600" />}
                    label="Total Reports"
                    value={summary.reports.toString()}
                />
                <SummaryCard
                    icon={<Leaf size={18} className="text-emerald-600" />}
                    label="Total Impact Score"
                    value={summary.totalImpactScore.toLocaleString()}
                />
            </div>

            <div className="bg-white rounded-xl border border-gray-100 p-4">
                <h2 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                    <TrendingUp size={16} className="text-green-600" />
                    Waste Trend Over Time
                </h2>
                <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={displayData.wasteOverTime}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" fontSize={11} />
                            <YAxis fontSize={11} />
                            <Tooltip />
                            <Line type="monotone" dataKey="wasteKg" stroke="#22c55e" strokeWidth={2} />
                        </LineChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="grid lg:grid-cols-2 gap-4">
                <div className="bg-white rounded-xl border border-gray-100 p-4">
                    <h2 className="font-semibold text-gray-900 mb-3">Waste Category Breakdown</h2>
                    <WasteBreakdownChart
                        data={displayData.categoryBreakdown.map((item) => ({
                            name: item.name,
                            value: item.count,
                        }))}
                    />
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4">
                    <h2 className="font-semibold text-gray-900 mb-3">Category Table</h2>
                    <div className="overflow-auto">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="text-left text-gray-500 border-b border-gray-100">
                                    <th className="py-2">Category</th>
                                    <th className="py-2">Count</th>
                                    <th className="py-2">Percentage</th>
                                </tr>
                            </thead>
                            <tbody>
                                {displayData.categoryBreakdown.map((item) => (
                                    <tr key={item.name} className="border-b border-gray-50">
                                        <td className="py-2 font-medium text-gray-800">{item.name}</td>
                                        <td className="py-2">{item.count}</td>
                                        <td className="py-2">{item.percentage}%</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 p-4">
                <h2 className="font-semibold text-gray-900 mb-3">Waste per Event (Stacked)</h2>
                <div className="h-80">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={displayData.eventBreakdown.map((event) => ({
                            eventId: event.eventId,
                            event: event.eventName.length > 18 ? `${event.eventName.slice(0, 18)}...` : event.eventName,
                            ...event.categories,
                        }))}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="event" fontSize={11} />
                            <YAxis fontSize={11} />
                            <Tooltip />
                            <Legend />
                            <Bar dataKey="plastic" stackId="waste" fill={CATEGORY_COLORS.plastic} />
                            <Bar dataKey="bags" stackId="waste" fill={CATEGORY_COLORS.bags} />
                            <Bar dataKey="food" stackId="waste" fill={CATEGORY_COLORS.food} />
                            <Bar dataKey="metal" stackId="waste" fill={CATEGORY_COLORS.metal} />
                            <Bar dataKey="glass" stackId="waste" fill={CATEGORY_COLORS.glass} />
                            <Bar dataKey="foam" stackId="waste" fill={CATEGORY_COLORS.foam} />
                            <Bar dataKey="paper" stackId="waste" fill={CATEGORY_COLORS.paper} />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="bg-white rounded-xl border border-gray-100 p-4">
                <h2 className="font-semibold text-gray-900 mb-3">Impact Score Growth</h2>
                <div className="h-72">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={displayData.impactGrowth}>
                            <CartesianGrid strokeDasharray="3 3" />
                            <XAxis dataKey="date" fontSize={11} />
                            <YAxis fontSize={11} />
                            <Tooltip />
                            <Area
                                type="monotone"
                                dataKey="cumulativeImpactScore"
                                stroke="#3b82f6"
                                fill="#bfdbfe"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            <div className="space-y-4">
                {filtered.eventBreakdown.map((item) => (
                    <button
                        key={item.eventId}
                        onClick={() => setSelectedEventId(item.eventId)}
                        className={`w-full text-left bg-white rounded-xl border p-5 transition ${
                            selectedEventId === item.eventId
                                ? "border-green-300 shadow-sm"
                                : "border-gray-100 hover:border-gray-200"
                        }`}
                    >
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                            <div>
                                <h3 className="font-semibold text-gray-900">{item.eventName}</h3>
                                <div className="text-sm text-gray-500 mt-1 flex flex-wrap gap-3">
                                    <span className="inline-flex items-center gap-1">
                                        <CalendarDays size={13} /> {new Date(item.date).toLocaleDateString()}
                                    </span>
                                </div>
                                <div className="mt-2 text-sm text-gray-700">
                                    Waste collected: <span className="font-semibold">{item.totalWasteKg.toFixed(1)} kg</span>
                                </div>
                            </div>
                            <div className="text-right">
                                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-green-100 text-green-700 text-xs font-semibold">
                                    <Star size={12} />
                                    Impact Score: {item.totalImpactScore}
                                </span>
                            </div>
                        </div>
                    </button>
                ))}

                {selectedEvent && (
                    <div className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-4 text-sm text-indigo-800">
                        Showing focused analytics for <span className="font-semibold">{selectedEvent.eventName}</span>.
                    </div>
                )}
                {filtered.eventBreakdown.length === 0 && (
                    <div className="bg-white rounded-xl border border-gray-100 p-10 text-center text-gray-500 text-sm">
                        No participation data found for this period.
                    </div>
                )}
            </div>
        </div>
    );
}

function SummaryCard({
    icon,
    label,
    value,
}: {
    icon: ReactNode;
    label: string;
    value: string;
}) {
    return (
        <div className="bg-white rounded-xl border border-gray-100 p-4">
            <div className="inline-flex p-2 rounded-lg bg-gray-50 mb-2">{icon}</div>
            <p className="text-2xl font-bold text-gray-900">{value}</p>
            <p className="text-xs text-gray-500 mt-1">{label}</p>
        </div>
    );
}

