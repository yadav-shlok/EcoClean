import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { notFound } from "next/navigation";
import Link from "next/link";
import { format } from "date-fns";
import type { ReactNode } from "react";
import {
    MapPin,
    CalendarDays,
    Users,
    Recycle,
    Star,
    Clock,
    User,
    MessageSquare,
    ImageIcon,
} from "lucide-react";
import JoinButton from "./JoinButton";
import EventLocationMap from "./EventLocationMap";
import PosterGeneratorButton from "@/components/events/PosterGeneratorButton";

function haversineDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number
): number {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function EventDescription({
    description,
    eventDate,
    location,
}: {
    description: string;
    eventDate: Date;
    location: string;
}) {
    const normalizedDescription = description
        .replace(/\[insert date\]/gi, format(eventDate, "MMMM dd, yyyy"))
        .replace(/\[insert time\]/gi, format(eventDate, "h:mm a"))
        .replace(/\[insert location\]/gi, location)
        .trim();

    const blocks = normalizedDescription.split(/\n{2,}/).filter(Boolean);

    return (
        <div className="space-y-5 text-sm sm:text-base text-gray-600 leading-7">
            {blocks.map((block, index) => {
                const lines = block.split("\n").map((line) => line.trim()).filter(Boolean);
                const isList = lines.length > 0 && lines.every((line) => /^[-*]\s+/.test(line));
                const isDetailList =
                    lines.length > 1 && lines.every((line) => /^\*\*[^*]+:\*\*/.test(line));
                const text = lines.join(" ").replace(/^#{1,6}\s+/, "");

                if (isList) {
                    return (
                        <ul key={index} className="list-disc pl-5 space-y-1">
                            {lines.map((line, lineIndex) => (
                                <li key={lineIndex}>{renderInlineMarkdown(line.replace(/^[-*]\s+/, ""))}</li>
                            ))}
                        </ul>
                    );
                }

                if (isDetailList) {
                    return (
                        <div key={index} className="space-y-1">
                            {lines.map((line, lineIndex) => (
                                <p key={lineIndex}>{renderInlineMarkdown(line)}</p>
                            ))}
                        </div>
                    );
                }

                return (
                    <p
                        key={index}
                        className={index === 0 && /^\*\*[^*]+\*\*$/.test(text) ? "text-lg font-semibold text-gray-800" : ""}
                    >
                        {renderInlineMarkdown(text)}
                    </p>
                );
            })}
        </div>
    );
}

function renderInlineMarkdown(text: string): ReactNode[] {
    return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter(Boolean).map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
            return <strong key={index} className="font-semibold text-gray-800">{part.slice(2, -2)}</strong>;
        }

        if (part.startsWith("*") && part.endsWith("*")) {
            return <em key={index}>{part.slice(1, -1)}</em>;
        }

        return part;
    });
}

export default async function EventDetailPage({
    params,
}: {
    params: { id: string };
}) {
    const session = await auth();

    const event = await prisma.event.findUnique({
        where: { id: params.id },
        include: {
            organizer: {
                select: {
                    id: true,
                    name: true,
                    image: true,
                    organizerProfile: {
                        select: {
                            totalEventsOrganized: true,
                            averageRating: true,
                            isVerified: true,
                        },
                    },
                },
            },
            participants: {
                include: {
                    user: { select: { id: true, name: true, image: true } },
                },
                orderBy: { joinedAt: "desc" },
            },
            gallery: {
                orderBy: { createdAt: "desc" },
                include: {
                    uploadedBy: { select: { name: true } },
                },
            },
            wasteReports: {
                where: { isValid: true },
                select: { weightKg: true, detectedWasteTypes: true },
            },
        },
    });

    if (!event) notFound();

    const hasJoined = session?.user
        ? event.participants.some((p) => p.user.id === session.user.id)
        : false;

    const canGeneratePoster =
        !!session?.user?.id &&
        (session.user.id === event.organizerId || session.user.role === "ADMIN");

    const averageRating =
        event.participants.filter((p) => p.rating).length > 0
            ? event.participants.reduce((sum, p) => sum + (p.rating || 0), 0) /
            event.participants.filter((p) => p.rating).length
            : 0;

    const collectedWaste = event.wasteReports.reduce(
        (sum, r) => sum + r.weightKg,
        0
    );
    const progressPercent = Math.min(
        (collectedWaste / event.wasteGoalKg) * 100,
        100
    );

    // ─── Event Impact Report data ───
    const wasteByType: Record<string, number> = {};
    for (const report of event.wasteReports) {
        const types = report.detectedWasteTypes;
        if (types.length === 0) {
            wasteByType["Other"] = (wasteByType["Other"] || 0) + report.weightKg;
        } else {
            const perType = report.weightKg / types.length;
            for (const t of types) {
                const lower = t.toLowerCase();
                let label = "Other";
                if (lower.includes("plastic")) label = "Plastic";
                else if (lower.includes("glass")) label = "Glass";
                else if (lower.includes("metal") || lower.includes("alumin")) label = "Metal";
                else if (lower.includes("paper") || lower.includes("cardboard")) label = "Paper";
                else if (lower.includes("organic") || lower.includes("food")) label = "Organic";
                wasteByType[label] = (wasteByType[label] || 0) + perType;
            }
        }
    }

    const wasteBreakdown = Object.entries(wasteByType)
        .map(([name, value]) => ({ name, value: Math.round(value * 10) / 10 }))
        .sort((a, b) => b.value - a.value);

    const maxWaste = wasteBreakdown.length > 0 ? wasteBreakdown[0].value : 0;
    const co2Saved = Math.round(collectedWaste * 2.5 * 10) / 10;

    const typeColors: Record<string, string> = {
        Plastic: "bg-blue-500",
        Glass: "bg-cyan-500",
        Metal: "bg-amber-500",
        Paper: "bg-yellow-500",
        Organic: "bg-green-500",
        Other: "bg-gray-400",
    };

    const beforePhotos = event.gallery.filter((g) => g.type === "BEFORE");
    const afterPhotos = event.gallery.filter((g) => g.type === "AFTER");
    const duringPhotos = event.gallery.filter((g) => g.type === "DURING");

    return (
        <div className="min-h-screen bg-gray-50">
            {/* Cover */}
            <div className="h-64 md:h-80 bg-gradient-to-br from-green-200 to-emerald-200 relative">
                {event.coverImage ? (
                    <img
                        src={event.coverImage}
                        alt={event.title}
                        className="w-full h-full object-cover"
                    />
                ) : (
                    <div className="w-full h-full flex items-center justify-center">
                        <Recycle size={80} className="text-green-300" />
                    </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                <div className="absolute bottom-6 left-0 right-0 container mx-auto max-w-6xl px-4 lg:px-8">
                    <StatusBadge status={event.status} />
                    <h1 className="text-3xl md:text-4xl font-extrabold text-white mt-2">
                        {event.title}
                    </h1>
                </div>
            </div>

            <div className="container mx-auto max-w-6xl px-4 lg:px-8 py-8">
                <div className="grid lg:grid-cols-3 gap-8">
                    {/* Main Content */}
                    <div className="lg:col-span-2 space-y-8">
                        {/* Event Details */}
                        <div className="bg-white rounded-xl border border-gray-100 p-6 space-y-4">
                            {canGeneratePoster && (
                                <div className="flex justify-end">
                                    <PosterGeneratorButton
                                        event={{
                                            id: event.id,
                                            title: event.title,
                                            date: event.date.toISOString(),
                                            location: event.location,
                                            organizerName:
                                                event.organizer.name || "Organizer",
                                            coverImage: event.coverImage || null,
                                        }}
                                    />
                                </div>
                            )}
                            <div className="grid sm:grid-cols-2 gap-4">
                                <InfoRow icon={<CalendarDays size={18} />} label="Date">
                                    {format(new Date(event.date), "EEEE, MMMM dd, yyyy · h:mm a")}
                                </InfoRow>
                                <InfoRow icon={<MapPin size={18} />} label="Location">
                                    {event.location}
                                </InfoRow>
                                <InfoRow icon={<Recycle size={18} />} label="Waste Goal">
                                    {event.wasteGoalKg} kg
                                </InfoRow>
                                <InfoRow icon={<Users size={18} />} label="Participants">
                                    {event.participants.length} joined
                                </InfoRow>
                            </div>

                            {/* Waste progress */}
                            <div className="pt-4 border-t border-gray-100">
                                <div className="flex justify-between text-sm mb-2">
                                    <span className="font-medium text-gray-700">
                                        Waste Collected
                                    </span>
                                    <span className="text-gray-500">
                                        {collectedWaste.toFixed(1)} / {event.wasteGoalKg} kg
                                    </span>
                                </div>
                                <div className="w-full bg-gray-100 rounded-full h-3">
                                    <div
                                        className="bg-gradient-to-r from-green-400 to-emerald-500 h-3 rounded-full transition-all"
                                        style={{ width: `${progressPercent}%` }}
                                    />
                                </div>
                            </div>
                        </div>

                        {/* Description */}
                        <div className="bg-white rounded-xl border border-gray-100 p-6">
                            <h2 className="font-semibold text-gray-900 mb-3">About this Event</h2>
                            <EventDescription
                                description={event.description}
                                eventDate={event.date}
                                location={event.location}
                            />
                        </div>

                        {/* Event Impact Report */}
                        {event.wasteReports.length > 0 && (
                            <div className="bg-white rounded-xl border border-gray-100 p-6">
                                <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                                    <Recycle size={18} className="text-green-500" /> Event Impact Report
                                </h2>

                                <div className="grid grid-cols-3 gap-4 mb-6">
                                    <div className="text-center p-3 bg-green-50 rounded-xl">
                                        <p className="text-2xl font-bold text-green-600">{collectedWaste.toFixed(1)}</p>
                                        <p className="text-xs text-gray-500 mt-1">kg Collected</p>
                                    </div>
                                    <div className="text-center p-3 bg-emerald-50 rounded-xl">
                                        <p className="text-2xl font-bold text-emerald-600">{co2Saved}</p>
                                        <p className="text-xs text-gray-500 mt-1">kg CO₂ Saved</p>
                                    </div>
                                    <div className="text-center p-3 bg-blue-50 rounded-xl">
                                        <p className="text-2xl font-bold text-blue-600">{event.participants.length}</p>
                                        <p className="text-xs text-gray-500 mt-1">Volunteers</p>
                                    </div>
                                </div>

                                {wasteBreakdown.length > 0 && (
                                    <div>
                                        <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">
                                            Waste Breakdown
                                        </h3>
                                        <div className="space-y-2.5">
                                            {wasteBreakdown.map((item) => (
                                                <div key={item.name}>
                                                    <div className="flex justify-between text-sm mb-1">
                                                        <span className="text-gray-700 font-medium">{item.name}</span>
                                                        <span className="text-gray-500">{item.value} kg</span>
                                                    </div>
                                                    <div className="w-full bg-gray-100 rounded-full h-2">
                                                        <div
                                                            className={`h-2 rounded-full transition-all ${typeColors[item.name] || "bg-gray-400"}`}
                                                            style={{ width: `${maxWaste > 0 ? (item.value / maxWaste) * 100 : 0}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Map */}
                        <div className="bg-white rounded-xl border border-gray-100 p-6">
                            <h2 className="font-semibold text-gray-900 mb-4">Event Location</h2>
                            <EventLocationMap
                                latitude={event.latitude}
                                longitude={event.longitude}
                                title={event.title}
                                location={event.location}
                            />
                        </div>

                        {/* Photo Gallery */}
                        {event.gallery.length > 0 && (
                            <div className="bg-white rounded-xl border border-gray-100 p-6">
                                <div className="flex items-center justify-between gap-4 mb-4">
                                    <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                                        <ImageIcon size={18} /> Photo Gallery
                                    </h2>
                                    <Link
                                        href={`/events/${event.id}/gallery`}
                                        className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
                                    >
                                        View all
                                    </Link>
                                </div>
                                {[
                                    { label: "Before", photos: beforePhotos },
                                    { label: "During", photos: duringPhotos },
                                    { label: "After", photos: afterPhotos },
                                ].map(
                                    ({ label, photos }) =>
                                        photos.length > 0 && (
                                            <div key={label} className="mb-6 last:mb-0">
                                                <h3 className="text-sm font-medium text-gray-500 uppercase tracking-wider mb-3">
                                                    {label}
                                                </h3>
                                                <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                                                    {photos.map((photo) => (
                                                        <div
                                                            key={photo.id}
                                                            className="relative rounded-lg overflow-hidden group"
                                                        >
                                                            <img
                                                                src={photo.imageUrl}
                                                                alt={photo.caption || ""}
                                                                className="w-full h-40 object-cover group-hover:scale-105 transition-transform"
                                                            />
                                                            {photo.caption && (
                                                                <div className="absolute bottom-0 left-0 right-0 bg-black/50 p-2">
                                                                    <p className="text-white text-xs truncate">
                                                                        {photo.caption}
                                                                    </p>
                                                                </div>
                                                            )}
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )
                                )}
                            </div>
                        )}

                        {/* Feedback & Ratings */}
                        <div className="bg-white rounded-xl border border-gray-100 p-6">
                            <h2 className="font-semibold text-gray-900 mb-4 flex items-center gap-2">
                                <MessageSquare size={18} /> Feedback & Ratings
                            </h2>

                            {averageRating > 0 && (
                                <div className="flex items-center gap-3 mb-6 p-4 bg-amber-50 rounded-xl">
                                    <div className="text-3xl font-bold text-amber-600">
                                        {averageRating.toFixed(1)}
                                    </div>
                                    <div>
                                        <div className="flex gap-0.5">
                                            {[1, 2, 3, 4, 5].map((s) => (
                                                <Star
                                                    key={s}
                                                    size={16}
                                                    className={
                                                        s <= Math.round(averageRating)
                                                            ? "text-amber-400 fill-amber-400"
                                                            : "text-gray-300"
                                                    }
                                                />
                                            ))}
                                        </div>
                                        <p className="text-xs text-gray-500 mt-0.5">
                                            {event.participants.filter((p) => p.rating).length} reviews
                                        </p>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-4">
                                {event.participants
                                    .filter((p) => p.feedback)
                                    .map((p) => (
                                        <div
                                            key={p.id}
                                            className="flex gap-3 p-3 rounded-lg border border-gray-50"
                                        >
                                            {p.user.image ? (
                                                <img
                                                    src={p.user.image}
                                                    alt=""
                                                    className="h-8 w-8 rounded-full"
                                                />
                                            ) : (
                                                <div className="h-8 w-8 rounded-full bg-green-100 flex items-center justify-center text-green-700 text-xs font-bold">
                                                    {p.user.name?.[0]}
                                                </div>
                                            )}
                                            <div className="flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-medium text-gray-800">
                                                        {p.user.name}
                                                    </span>
                                                    {p.rating && (
                                                        <div className="flex gap-0.5">
                                                            {[1, 2, 3, 4, 5].map((s) => (
                                                                <Star
                                                                    key={s}
                                                                    size={10}
                                                                    className={
                                                                        s <= p.rating!
                                                                            ? "text-amber-400 fill-amber-400"
                                                                            : "text-gray-300"
                                                                    }
                                                                />
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                                <p className="text-sm text-gray-600 mt-1">
                                                    {p.feedback}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                {event.participants.filter((p) => p.feedback).length === 0 && (
                                    <p className="text-sm text-gray-400 text-center py-4">
                                        No feedback submitted yet.
                                    </p>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Sidebar */}
                    <div className="space-y-6">
                        {/* Join Card */}
                        <div className="bg-white rounded-xl border border-gray-100 p-6 sticky top-20">
                            <JoinButton
                                eventId={event.id}
                                hasJoined={hasJoined}
                                isLoggedIn={!!session?.user}
                                eventStatus={event.status}
                            />

                            {/* Organizer */}
                            <div className="mt-6 pt-6 border-t border-gray-100">
                                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                                    Organized by
                                </p>
                                <Link href={`/organizers/${event.organizer.id}`} className="flex items-center gap-3 hover:bg-green-50 -mx-2 px-2 py-1.5 rounded-lg transition-colors">
                                    {event.organizer.image ? (
                                        <img
                                            src={event.organizer.image}
                                            alt=""
                                            className="h-10 w-10 rounded-full border-2 border-green-200"
                                        />
                                    ) : (
                                        <div className="h-10 w-10 rounded-full bg-green-100 flex items-center justify-center text-green-700 font-bold">
                                            {event.organizer.name?.[0] ?? "O"}
                                        </div>
                                    )}
                                    <div>
                                        <p className="text-sm font-semibold text-gray-800 group-hover:text-green-700">
                                            {event.organizer.name}
                                        </p>
                                        {event.organizer.organizerProfile && (
                                            <div className="flex items-center gap-2 text-xs text-gray-500">
                                                <span>
                                                    {event.organizer.organizerProfile.totalEventsOrganized}{" "}
                                                    events organized
                                                </span>
                                                {event.organizer.organizerProfile.averageRating >
                                                    0 && (
                                                    <span className="inline-flex items-center gap-1 text-amber-600">
                                                        <Star
                                                            size={12}
                                                            className="fill-amber-400 text-amber-400"
                                                        />
                                                        {event.organizer.organizerProfile.averageRating.toFixed(
                                                            1
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                </Link>
                            </div>

                            {/* Participant Avatars */}
                            <div className="mt-6 pt-6 border-t border-gray-100">
                                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider mb-3">
                                    Participants ({event.participants.length})
                                </p>
                                <div className="flex -space-x-2">
                                    {event.participants.slice(0, 8).map((p) =>
                                        p.user.image ? (
                                            <img
                                                key={p.id}
                                                src={p.user.image}
                                                alt=""
                                                className="h-8 w-8 rounded-full border-2 border-white"
                                                title={p.user.name || ""}
                                            />
                                        ) : (
                                            <div
                                                key={p.id}
                                                className="h-8 w-8 rounded-full bg-green-100 border-2 border-white flex items-center justify-center text-green-700 text-[10px] font-bold"
                                                title={p.user.name || ""}
                                            >
                                                {p.user.name?.[0]}
                                            </div>
                                        )
                                    )}
                                    {event.participants.length > 8 && (
                                        <div className="h-8 w-8 rounded-full bg-gray-100 border-2 border-white flex items-center justify-center text-gray-600 text-[10px] font-bold">
                                            +{event.participants.length - 8}
                                        </div>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}

function StatusBadge({ status }: { status: string }) {
    const styles: Record<string, string> = {
        UPCOMING: "bg-blue-500",
        ONGOING: "bg-amber-500",
        COMPLETED: "bg-green-600",
    };
    return (
        <span
            className={`inline-block px-3 py-1 rounded-full text-xs font-bold text-white capitalize ${styles[status] || "bg-gray-500"
                }`}
        >
            {status.toLowerCase()}
        </span>
    );
}

function InfoRow({
    icon,
    label,
    children,
}: {
    icon: React.ReactNode;
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex items-start gap-3">
            <div className="mt-0.5 text-gray-400">{icon}</div>
            <div>
                <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">
                    {label}
                </p>
                <p className="text-sm text-gray-800 mt-0.5">{children}</p>
            </div>
        </div>
    );
}
