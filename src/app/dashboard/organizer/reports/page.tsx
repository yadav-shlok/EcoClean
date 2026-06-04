import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { FileText } from "lucide-react";
import ReportsClient from "./ReportsClient";

export default async function OrganizerReportsPage() {
    const session = await auth();
    if (!session?.user?.id) redirect("/login");
    if (session.user.role !== "ORGANIZER" && session.user.role !== "ADMIN") {
        redirect("/dashboard");
    }

    const reports = await prisma.wasteReport.findMany({
        where:
            session.user.role === "ADMIN"
                ? undefined
                : { event: { organizerId: session.user.id } },
        include: {
            user: { select: { id: true, name: true, email: true, image: true } },
            event: {
                select: {
                    id: true,
                    title: true,
                    date: true,
                    location: true,
                    wasteGoalKg: true,
                    organizerId: true,
                    organizer: { select: { name: true, email: true } },
                },
            },
        },
        orderBy: { createdAt: "desc" },
        take: 100,
    });

    const eventIds = Array.from(new Set(reports.map((report) => report.eventId)));
    const uploaderIds = Array.from(new Set(reports.map((report) => report.userId)));

    const [events, galleryEntries] = await Promise.all([
        prisma.event.findMany({
            where:
                session.user.role === "ADMIN"
                    ? undefined
                    : { organizerId: session.user.id },
            orderBy: { createdAt: "desc" },
            select: { id: true, title: true },
        }),
        prisma.eventGallery.findMany({
            where: {
                eventId: { in: eventIds.length > 0 ? eventIds : [""] },
                uploadedById: { in: uploaderIds.length > 0 ? uploaderIds : [""] },
                type: { in: ["BEFORE", "AFTER"] },
            },
            orderBy: { createdAt: "desc" },
            select: {
                eventId: true,
                uploadedById: true,
                imageUrl: true,
                type: true,
                isApproved: true,
            },
        }),
    ]);

    const galleryMap = new Map<
        string,
        { beforeImage: string | null; afterImage: string | null; imagesApproved: boolean }
    >();
    for (const entry of galleryEntries) {
        const key = `${entry.eventId}:${entry.uploadedById}`;
        const current = galleryMap.get(key) ?? {
            beforeImage: null,
            afterImage: null,
            imagesApproved: false,
        };
        if (entry.type === "BEFORE" && !current.beforeImage) current.beforeImage = entry.imageUrl;
        if (entry.type === "AFTER" && !current.afterImage) current.afterImage = entry.imageUrl;
        current.imagesApproved = current.imagesApproved || entry.isApproved;
        galleryMap.set(key, current);
    }

    return (
        <div className="space-y-6">
            <div className="flex items-start justify-between gap-4 flex-wrap">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <FileText size={22} className="text-indigo-600" />
                        Reports
                    </h1>
                    <p className="text-sm text-gray-500 mt-1">
                        Review volunteer waste submissions and approve validated cleanups.
                    </p>
                </div>
            </div>

            <ReportsClient
                initialReports={reports.map((r) => ({
                    id: r.id,
                    createdAt: r.createdAt.toISOString(),
                    imageUrl: r.imageUrl,
                    user: {
                        id: r.user.id,
                        name: r.user.name,
                        email: r.user.email,
                        image: r.user.image,
                    },
                    event: {
                        id: r.event.id,
                        title: r.event.title,
                        date: r.event.date.toISOString(),
                        location: r.event.location,
                        wasteGoalKg: r.event.wasteGoalKg,
                        organizerName: r.event.organizer.name,
                    },
                    wasteTypes: r.detectedWasteTypes,
                    estimatedWeightKg: r.weightKg,
                    confidence: null,
                    impactScore: r.impactScore,
                    summary: null,
                    needsReview: !r.validatedAt,
                    isValid: r.isValid,
                    isSuspicious: r.isSuspicious,
                    suspiciousReasons: r.suspiciousReasons,
                    beforeImage:
                        galleryMap.get(`${r.eventId}:${r.userId}`)?.beforeImage ?? null,
                    afterImage: galleryMap.get(`${r.eventId}:${r.userId}`)?.afterImage ?? null,
                    imagesApproved:
                        galleryMap.get(`${r.eventId}:${r.userId}`)?.imagesApproved ?? false,
                }))}
                events={events}
            />
        </div>
    );
}

