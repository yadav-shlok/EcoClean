import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

export const dynamic = "force-dynamic";

const CATEGORY_ORDER = [
    "Plastic Bottles",
    "Plastic Bags",
    "Food Wrappers",
    "Metal Cans",
    "Glass Bottles",
    "Foam",
    "Paper",
] as const;

type CategoryName = (typeof CATEGORY_ORDER)[number];

export async function GET(request: Request) {
    try {
        const url = new URL(request.url);
        const dashboard = url.searchParams.get("dashboard") === "1";
        if (dashboard) {
            return getDashboardStats();
        }

        // ─── Overall aggregates ───
        const [wasteAgg, eventCount, volunteerCount, co2Factor] = await Promise.all([
            prisma.wasteReport.aggregate({
                _sum: { weightKg: true },
                where: { isValid: true },
            }),
            prisma.event.count(),
            prisma.user.count({ where: { role: "VOLUNTEER" } }),
            // CO2 estimate: ~2.5 kg CO2 saved per kg waste recycled (rough EPA estimate)
            Promise.resolve(2.5),
        ]);

        const totalWasteKg = Math.round(wasteAgg._sum.weightKg ?? 0);
        const co2Saved = Math.round(totalWasteKg * co2Factor);

        // ─── Waste type breakdown (for pie chart) ───
        // detectedWasteTypes is String[], we flatten and count
        const allReports = await prisma.wasteReport.findMany({
            where: { isValid: true },
            select: { detectedWasteTypes: true, weightKg: true },
        });

        const wasteByType: Record<string, number> = {};
        for (const report of allReports) {
            const types = report.detectedWasteTypes;
            if (types.length === 0) {
                wasteByType["Other"] = (wasteByType["Other"] || 0) + report.weightKg;
            } else {
                const perType = report.weightKg / types.length;
                for (const t of types) {
                    const label = normalizeWasteType(t);
                    wasteByType[label] = (wasteByType[label] || 0) + perType;
                }
            }
        }

        const wasteBreakdown = Object.entries(wasteByType)
            .map(([name, value]) => ({ name, value: Math.round(value * 10) / 10 }))
            .sort((a, b) => b.value - a.value);

        // ─── Monthly waste collection (last 12 months, for bar chart) ───
        const now = new Date();
        const twelveMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 11, 1);

        const monthlyReports = await prisma.wasteReport.findMany({
            where: {
                isValid: true,
                createdAt: { gte: twelveMonthsAgo },
            },
            select: { createdAt: true, weightKg: true },
        });

        const monthlyData: Record<string, number> = {};
        // Pre-fill 12 months
        for (let i = 0; i < 12; i++) {
            const d = new Date(now.getFullYear(), now.getMonth() - 11 + i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            monthlyData[key] = 0;
        }

        for (const r of monthlyReports) {
            const d = new Date(r.createdAt);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            if (key in monthlyData) {
                monthlyData[key] += r.weightKg;
            }
        }

        const monthlyWaste = Object.entries(monthlyData).map(([month, kg]) => ({
            month: formatMonth(month),
            kg: Math.round(kg * 10) / 10,
        }));

        // ─── Top 5 events by impact ───
        const topEvents = await prisma.event.findMany({
            select: {
                id: true,
                title: true,
                date: true,
                location: true,
                wasteReports: {
                    where: { isValid: true },
                    select: { weightKg: true },
                },
                _count: { select: { participants: true } },
            },
            take: 50, // Fetch more then sort by waste
        });

        const topEventsByImpact = topEvents
            .map((e) => ({
                id: e.id,
                title: e.title,
                date: e.date.toISOString(),
                location: e.location,
                wasteKg: Math.round(e.wasteReports.reduce((s, r) => s + r.weightKg, 0) * 10) / 10,
                volunteers: e._count.participants,
            }))
            .sort((a, b) => b.wasteKg - a.wasteKg)
            .slice(0, 5);

        // ─── Top 5 cities by cleanup activity ───
        const allEvents = await prisma.event.findMany({
            select: {
                location: true,
                wasteReports: {
                    where: { isValid: true },
                    select: { weightKg: true },
                },
                _count: { select: { participants: true } },
            },
        });

        const cityMap: Record<string, { events: number; wasteKg: number; volunteers: number }> = {};
        for (const e of allEvents) {
            // Extract city name (last part of location, or entire string)
            const city = e.location.split(",").pop()?.trim() || e.location;
            if (!cityMap[city]) cityMap[city] = { events: 0, wasteKg: 0, volunteers: 0 };
            cityMap[city].events += 1;
            cityMap[city].wasteKg += e.wasteReports.reduce((s, r) => s + r.weightKg, 0);
            cityMap[city].volunteers += e._count.participants;
        }

        const topCities = Object.entries(cityMap)
            .map(([city, data]) => ({
                city,
                events: data.events,
                wasteKg: Math.round(data.wasteKg * 10) / 10,
                volunteers: data.volunteers,
            }))
            .sort((a, b) => b.wasteKg - a.wasteKg)
            .slice(0, 5);

        return NextResponse.json({
            totalWasteKg,
            totalEvents: eventCount,
            totalVolunteers: volunteerCount,
            co2Saved,
            wasteBreakdown,
            monthlyWaste,
            topEvents: topEventsByImpact,
            topCities,
        });
    } catch (error) {
        console.error("Stats API error:", error);
        return NextResponse.json({ error: "Failed to load stats" }, { status: 500 });
    }
}

async function getDashboardStats() {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const scope =
        session.user.role === "ORGANIZER" || session.user.role === "ADMIN"
            ? "organizer"
            : "volunteer";

    const eventWhere =
        scope === "organizer"
            ? session.user.role === "ADMIN"
                ? {}
                : { organizerId: session.user.id }
            : { participants: { some: { userId: session.user.id } } };

    const reportWhere =
        scope === "organizer"
            ? session.user.role === "ADMIN"
                ? { isValid: true }
                : { isValid: true, event: { organizerId: session.user.id } }
            : { isValid: true, userId: session.user.id };

    const [events, reports] = await Promise.all([
        prisma.event.findMany({
            where: eventWhere,
            select: { id: true, title: true, date: true, status: true },
            orderBy: { date: "asc" },
        }),
        prisma.wasteReport.findMany({
            where: reportWhere,
            select: {
                id: true,
                eventId: true,
                weightKg: true,
                impactScore: true,
                detectedWasteTypes: true,
                createdAt: true,
            },
            orderBy: { createdAt: "asc" },
        }),
    ]);

    const totalWasteKg = Number(
        reports.reduce((sum, report) => sum + report.weightKg, 0).toFixed(2)
    );
    const totalImpactScore = Math.round(
        reports.reduce(
            (sum, report) => sum + (report.impactScore ?? report.weightKg * 10 + 50),
            0
        )
    );

    const categoryCounts: Record<CategoryName, number> = {
        "Plastic Bottles": 0,
        "Plastic Bags": 0,
        "Food Wrappers": 0,
        "Metal Cans": 0,
        "Glass Bottles": 0,
        Foam: 0,
        Paper: 0,
    };

    for (const report of reports) {
        const normalized = normalizeDetectedTypes(report.detectedWasteTypes);
        for (const name of normalized) {
            categoryCounts[name] += 1;
        }
    }

    const totalItems = Object.values(categoryCounts).reduce((a, b) => a + b, 0);
    const categoryBreakdown = CATEGORY_ORDER.map((name) => {
        const count = categoryCounts[name];
        return {
            name,
            count,
            percentage: totalItems > 0 ? Number(((count / totalItems) * 100).toFixed(1)) : 0,
        };
    });

    const wasteOverTimeMap = new Map<string, number>();
    for (const report of reports) {
        const key = report.createdAt.toISOString().slice(0, 10);
        wasteOverTimeMap.set(key, (wasteOverTimeMap.get(key) ?? 0) + report.weightKg);
    }

    const wasteOverTime = Array.from(wasteOverTimeMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, wasteKg]) => ({ date, wasteKg: Number(wasteKg.toFixed(2)) }));

    const impactGrowth = wasteOverTime.reduce<
        { date: string; cumulativeImpactScore: number; dailyImpactScore: number }[]
    >((acc, point) => {
        const previous = acc.length > 0 ? acc[acc.length - 1].cumulativeImpactScore : 0;
        const dailyImpactScore = Math.round(point.wasteKg * 10 + 50);
        acc.push({
            date: point.date,
            dailyImpactScore,
            cumulativeImpactScore: previous + dailyImpactScore,
        });
        return acc;
    }, []);

    const eventMap = new Map<
        string,
        {
            eventId: string;
            eventName: string;
            date: string;
            status: string;
            totalWasteKg: number;
            totalImpactScore: number;
            reportCount: number;
            categories: Record<string, number>;
        }
    >();

    for (const event of events) {
        eventMap.set(event.id, {
            eventId: event.id,
            eventName: event.title,
            date: event.date.toISOString(),
            status: event.status,
            totalWasteKg: 0,
            totalImpactScore: 0,
            reportCount: 0,
            categories: {
                plastic: 0,
                metal: 0,
                glass: 0,
                paper: 0,
                food: 0,
                foam: 0,
                bags: 0,
            },
        });
    }

    for (const report of reports) {
        const event = eventMap.get(report.eventId);
        if (!event) continue;
        event.totalWasteKg += report.weightKg;
        event.totalImpactScore += report.impactScore ?? report.weightKg * 10 + 50;
        event.reportCount += 1;
        const normalized = normalizeDetectedTypes(report.detectedWasteTypes);
        for (const item of normalized) {
            const key = toCategoryKey(item);
            event.categories[key] += 1;
        }
    }

    const eventBreakdown = Array.from(eventMap.values()).map((event) => ({
        ...event,
        totalWasteKg: Number(event.totalWasteKg.toFixed(2)),
        totalImpactScore: Math.round(event.totalImpactScore),
    }));

    return NextResponse.json({
        totalWasteKg,
        totalImpactScore,
        totalEvents: events.length,
        categoryBreakdown,
        wasteOverTime,
        impactGrowth,
        eventBreakdown,
    });
}

function normalizeWasteType(raw: string): string {
    const lower = raw.toLowerCase();
    if (lower.includes("plastic")) return "Plastic";
    if (lower.includes("glass")) return "Glass";
    if (lower.includes("metal") || lower.includes("alumin")) return "Metal";
    if (lower.includes("paper") || lower.includes("cardboard")) return "Paper";
    if (lower.includes("organic") || lower.includes("food")) return "Organic";
    if (lower.includes("e-waste") || lower.includes("electronic")) return "E-Waste";
    if (lower.includes("textile") || lower.includes("cloth")) return "Textile";
    return "Other";
}

function normalizeDetectedTypes(input: string[]): CategoryName[] {
    const normalized: CategoryName[] = [];
    for (const raw of input) {
        const lower = raw.toLowerCase();
        if (lower.includes("bag")) normalized.push("Plastic Bags");
        else if (lower.includes("wrapper") || lower.includes("food"))
            normalized.push("Food Wrappers");
        else if (lower.includes("metal") || lower.includes("can")) normalized.push("Metal Cans");
        else if (lower.includes("glass")) normalized.push("Glass Bottles");
        else if (lower.includes("foam") || lower.includes("styro")) normalized.push("Foam");
        else if (lower.includes("paper") || lower.includes("cardboard")) normalized.push("Paper");
        else if (lower.includes("plastic")) normalized.push("Plastic Bottles");
    }
    return normalized;
}

function toCategoryKey(name: CategoryName) {
    if (name === "Plastic Bottles") return "plastic";
    if (name === "Plastic Bags") return "bags";
    if (name === "Food Wrappers") return "food";
    if (name === "Metal Cans") return "metal";
    if (name === "Glass Bottles") return "glass";
    if (name === "Foam") return "foam";
    return "paper";
}

function formatMonth(ym: string): string {
    const [year, month] = ym.split("-");
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return `${months[parseInt(month) - 1]} ${year.slice(2)}`;
}
