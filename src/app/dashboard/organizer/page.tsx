import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect } from "next/navigation";
import { format } from "date-fns";
import Link from "next/link";
import {
    Settings,
    CalendarDays,
    MapPin,
    Users,
    Recycle,
    Plus,
    CheckCircle2,
    Clock,
    Loader2,
    Eye,
} from "lucide-react";
import { Metadata } from "next";
import CompleteEventButton from "@/components/organizer/CompleteEventButton";
import AutoStartEvents from "./AutoStartEvents";
import Button from "@/components/ui/Button";

export const metadata: Metadata = {
    title: "Manage My Events | EcoClean",
    description: "Manage cleanups you have organized.",
};

interface SearchParams {
    status?: string;
}

export default async function ManageEventsPage({
    searchParams,
}: {
    searchParams: SearchParams;
}) {
    const session = await auth();
    if (!session?.user) redirect("/login");

    if (session.user.role !== "ORGANIZER" && session.user.role !== "ADMIN") {
        redirect("/dashboard");
    }

    const statusFilter = searchParams.status || "all";

    const whereClause: { organizerId: string; status?: "UPCOMING" | "ONGOING" | "COMPLETED" } = {
        organizerId: session.user.id,
    };
    if (statusFilter !== "all") {
        whereClause.status = statusFilter.toUpperCase() as "UPCOMING" | "ONGOING" | "COMPLETED";
    }

    const events = await prisma.event.findMany({
        where: whereClause,
        orderBy: { date: "desc" },
        include: {
            _count: {
                select: { participants: true, wasteReports: true },
            },
        },
    });

    const ongoingEvents = await prisma.event.findMany({
        where: { organizerId: session.user.id, status: "ONGOING" },
        orderBy: { date: "desc" },
        include: {
            _count: {
                select: { participants: true },
            },
        },
    });

    const tabs = [
        { value: "all", label: "All" },
        { value: "upcoming", label: "Upcoming" },
        { value: "ongoing", label: "Ongoing" },
        { value: "completed", label: "Completed" },
    ];

    const statusStyles: Record<string, string> = {
        UPCOMING: "bg-blue-100 text-blue-700",
        ONGOING: "bg-amber-100 text-amber-700",
        COMPLETED: "bg-green-100 text-green-700",
    };

    const statusIcons: Record<string, React.ReactNode> = {
        UPCOMING: <Clock size={12} />,
        ONGOING: <Loader2 size={12} className="animate-spin" />,
        COMPLETED: <CheckCircle2 size={12} />,
    };

    // Summary stats
    const totalParticipants = events.reduce(
        (sum, e) => sum + e._count.participants,
        0
    );
    const totalWasteReports = events.reduce(
        (sum, e) => sum + e._count.wasteReports,
        0
    );

    return (
        <div className="space-y-6">
            <AutoStartEvents
                events={events.map((event) => ({
                    id: event.id,
                    title: event.title,
                    date: event.date.toISOString(),
                    status: event.status,
                }))}
            />
            {/* Header */}
            <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <Settings size={24} className="text-green-600" />
                        Manage My Events
                    </h1>
                    <p className="text-gray-500 mt-1 text-sm">
                        Events you&apos;ve organized. Create, track, and manage
                        your cleanups.
                    </p>
                </div>
                <Link
                    href="/events/create"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors shadow-sm"
                >
                    <Plus size={16} /> Create Event
                </Link>
            </div>

            {/* Quick Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
                    <p className="text-2xl font-bold text-gray-900">
                        {events.length}
                    </p>
                    <p className="text-xs text-gray-500">Total Events</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
                    <p className="text-2xl font-bold text-blue-600">
                        {events.filter((e) => e.status === "UPCOMING").length}
                    </p>
                    <p className="text-xs text-gray-500">Upcoming</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
                    <p className="text-2xl font-bold text-green-600">
                        {totalParticipants}
                    </p>
                    <p className="text-xs text-gray-500">Total Participants</p>
                </div>
                <div className="bg-white rounded-xl border border-gray-100 p-4 text-center">
                    <p className="text-2xl font-bold text-amber-600">
                        {totalWasteReports}
                    </p>
                    <p className="text-xs text-gray-500">Waste Reports</p>
                </div>
            </div>

            {/* Status Tabs */}
            <div className="flex gap-2 flex-wrap">
                {tabs.map((tab) => (
                    <Link
                        key={tab.value}
                        href={`/dashboard/organizer?status=${tab.value}`}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${statusFilter === tab.value
                                ? "bg-green-100 text-green-700"
                                : "text-gray-500 hover:bg-gray-100"
                            }`}
                    >
                        {tab.label}
                    </Link>
                ))}
            </div>

            {/* Events List */}
            <div className="bg-white rounded-xl border border-green-200 p-5">
                <h2 className="text-lg font-semibold text-gray-900 mb-3">🟢 Ongoing Events</h2>
                {ongoingEvents.length === 0 ? (
                    <p className="text-sm text-gray-500">
                        No ongoing events right now. Start one from your upcoming events when ready.
                    </p>
                ) : (
                    <div className="space-y-3">
                        {ongoingEvents.map((event) => (
                            <div
                                key={event.id}
                                className="rounded-xl border border-green-300 bg-green-50/40 p-4 flex items-start justify-between gap-4 flex-wrap"
                            >
                                <div>
                                    <p className="font-semibold text-gray-900">{event.title}</p>
                                    <div className="text-sm text-gray-600 mt-1 flex flex-wrap gap-x-3 gap-y-1">
                                        <span className="inline-flex items-center gap-1">
                                            <MapPin size={13} /> {event.location}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <CalendarDays size={13} />
                                            {format(new Date(event.date), "MMM dd, yyyy")}
                                        </span>
                                        <span className="inline-flex items-center gap-1">
                                            <Users size={13} /> {event._count.participants} participants
                                        </span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Link href={`/dashboard/organizer/events/${event.id}/edit`}>
                                        <Button variant="outline" size="sm">Edit</Button>
                                    </Link>
                                    <Link
                                        href={`/events/${event.id}`}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
                                    >
                                        <Eye size={14} /> View
                                    </Link>
                                    <CompleteEventButton
                                        eventId={event.id}
                                        eventTitle={event.title}
                                    />
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {events.length === 0 ? (
                <div className="text-center py-16 bg-white rounded-xl border border-gray-100">
                    <CalendarDays
                        size={48}
                        className="mx-auto mb-4 text-gray-300"
                    />
                    <h3 className="text-lg font-semibold text-gray-700 mb-1">
                        No events found
                    </h3>
                    <p className="text-gray-400 text-sm mb-4">
                        {statusFilter === "all"
                            ? "You haven't organized any events yet."
                            : `No ${statusFilter} events.`}
                    </p>
                    <Link
                        href="/events/create"
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-green-600 text-white rounded-lg text-sm font-medium hover:bg-green-700 transition-colors"
                    >
                        <Plus size={14} /> Create Your First Event
                    </Link>
                </div>
            ) : (
                <div className="space-y-3">
                    {events.map((event) => (
                        <div
                            key={event.id}
                            className="bg-white rounded-xl border border-gray-100 p-5 hover:shadow-sm transition-all"
                        >
                            <div className="flex items-start justify-between gap-4 flex-wrap">
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-2">
                                        <h3 className="font-semibold text-gray-900 truncate">
                                            {event.title}
                                        </h3>
                                        <span
                                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0 ${statusStyles[event.status]
                                                }`}
                                        >
                                            {statusIcons[event.status]}
                                            {event.status}
                                        </span>
                                    </div>

                                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-500">
                                        <span className="flex items-center gap-1">
                                            <CalendarDays
                                                size={13}
                                                className="text-gray-400"
                                            />
                                            {format(
                                                new Date(event.date),
                                                "MMM dd, yyyy"
                                            )}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <MapPin
                                                size={13}
                                                className="text-gray-400"
                                            />
                                            {event.location}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Users
                                                size={13}
                                                className="text-gray-400"
                                            />
                                            {event._count.participants}{" "}
                                            participants
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <Recycle
                                                size={13}
                                                className="text-gray-400"
                                            />
                                            Goal: {event.wasteGoalKg} kg
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                    <Link href={`/dashboard/organizer/events/${event.id}/edit`}>
                                        <Button variant="outline" size="sm">Edit</Button>
                                    </Link>
                                    <Link
                                        href={`/events/${event.id}`}
                                        className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-gray-700 bg-gray-50 border border-gray-200 rounded-lg hover:bg-gray-100 transition-colors"
                                    >
                                        <Eye size={14} /> View
                                    </Link>
                                    {event.status !== "COMPLETED" && (
                                        <CompleteEventButton
                                            eventId={event.id}
                                            eventTitle={event.title}
                                        />
                                    )}
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
