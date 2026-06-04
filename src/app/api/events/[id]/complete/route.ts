import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import {
    updateLeaderboard,
    evaluateBadges,
    logPoints,
} from "@/lib/gamification";
import { recomputeOrganizerTrustScore, recomputeVolunteerReliabilityScore } from "@/lib/reputation";
import { revalidatePath } from "next/cache";

const COMPLETION_POINTS = 50; // Points awarded per participant on event completion

export async function POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const eventId = params.id;

    // Verify user is the organizer
    const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: { organizerId: true, status: true, title: true },
    });

    if (!event) {
        return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (event.organizerId !== session.user.id && session.user.role !== "ADMIN") {
        return NextResponse.json({ error: "Only the organizer can complete this event" }, { status: 403 });
    }

    if (event.status === "COMPLETED") {
        return NextResponse.json({ error: "Event is already completed" }, { status: 400 });
    }

    try {
        // Get all participants
        const participants = await prisma.eventParticipation.findMany({
            where: { eventId },
            include: {
                user: { select: { id: true, name: true } },
            },
        });

        // Only validated participants should receive completion points + certificates.
        // "Validated" for MVP means: user has at least 1 valid waste report for this event.
        const validatedReports = await prisma.wasteReport.findMany({
            where: { eventId, isValid: true },
            select: { userId: true },
        });
        const validatedUserIds = new Set(validatedReports.map((r) => r.userId));
        const validatedParticipants = participants.filter((p) =>
            validatedUserIds.has(p.userId)
        );

        // Update event status to COMPLETED
        await prisma.event.update({
            where: { id: eventId },
            data: { status: "COMPLETED" },
        });

        // Generate certificates for validated participants
        const certificateOps = validatedParticipants.map((p) => {
            const certUrl = `EcoClean_Certificate_${event.title.replace(/\s+/g, "_")}_${p.user.name?.replace(/\s+/g, "_") || p.userId}.pdf`;

            return prisma.certificate.create({
                data: {
                    userId: p.userId,
                    eventId,
                    certificateUrl: certUrl,
                },
            });
        });

        // Mark validated participations as certificate issued
        const participationUpdates = validatedParticipants.map((p) =>
            prisma.eventParticipation.update({
                where: { id: p.id },
                data: { certificateIssued: true },
            })
        );

        // Award completion points to validated participants
        const pointsUpdates = validatedParticipants.map((p) =>
            prisma.user.update({
                where: { id: p.userId },
                data: { points: { increment: COMPLETION_POINTS } },
            })
        );

        await prisma.$transaction([
            ...certificateOps,
            ...participationUpdates,
            ...pointsUpdates,
        ]);

        // Log points and update leaderboard/badges for each participant (non-blocking)
        // Done outside transaction since these are idempotent and non-critical
        await Promise.allSettled(
            validatedParticipants.map(async (p) => {
                await logPoints(
                    p.userId,
                    COMPLETION_POINTS,
                    `Event completed — ${event.title}`
                );
                await updateLeaderboard(p.userId);
                await evaluateBadges(p.userId);
                await recomputeVolunteerReliabilityScore(p.userId);
            })
        );

        await Promise.allSettled([recomputeOrganizerTrustScore(event.organizerId)]);

        revalidatePath("/dashboard/impact-stats");
        revalidatePath("/dashboard/organizer/impact");
        revalidatePath("/dashboard/organizer");
        revalidatePath(`/events/${eventId}`);

        return NextResponse.json({
            success: true,
            message: `Event marked as completed. ${validatedParticipants.length} certificate(s) issued and ${COMPLETION_POINTS} points awarded to each validated participant.`,
            certificatesIssued: validatedParticipants.length,
            pointsAwarded: COMPLETION_POINTS,
            validatedParticipants: validatedParticipants.length,
            totalParticipants: participants.length,
        });
    } catch (error) {
        console.error("Event completion error:", error);
        return NextResponse.json({ error: "Failed to complete event" }, { status: 500 });
    }
}
