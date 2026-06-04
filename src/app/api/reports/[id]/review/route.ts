import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { evaluateBadges, updateLeaderboard } from "@/lib/gamification";
import { revalidatePath } from "next/cache";

export async function POST(
    request: NextRequest,
    { params }: { params: { id: string } }
) {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (session.user.role !== "ORGANIZER" && session.user.role !== "ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = (await request.json()) as { action?: "approve" | "reject" };
    if (body.action !== "approve" && body.action !== "reject") {
        return NextResponse.json({ error: "Invalid action" }, { status: 400 });
    }

    const report = await prisma.wasteReport.findUnique({
        where: { id: params.id },
        include: {
            event: { select: { organizerId: true } },
        },
    });

    if (!report) {
        return NextResponse.json({ error: "Report not found" }, { status: 404 });
    }

    const canReview =
        session.user.role === "ADMIN" || report.event.organizerId === session.user.id;
    if (!canReview) {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    if (body.action === "reject") {
        await prisma.wasteReport.update({
            where: { id: report.id },
            data: {
                isValid: false,
                isSuspicious: true,
                suspiciousReasons: ["Rejected by organizer"],
            },
        });
        revalidatePath("/dashboard/organizer/reports");
        return NextResponse.json({ success: true });
    }

    const basePoints = 50;
    const bonusPoints = Math.floor(report.weightKg * 10);
    const pointsAwarded = basePoints + bonusPoints;

    await prisma.$transaction(async (tx) => {
        await tx.wasteReport.update({
            where: { id: report.id },
            data: {
                isValid: true,
                isSuspicious: false,
                validatedAt: new Date(),
            },
        });
        await tx.eventGallery.updateMany({
            where: {
                eventId: report.eventId,
                uploadedById: report.userId,
                type: { in: ["BEFORE", "AFTER"] },
            },
            data: {
                isApproved: true,
            },
        });

        const user = await tx.user.findUnique({
            where: { id: report.userId },
            select: { reliabilityScore: true },
        });
        if (!user) throw new Error("Volunteer not found");

        await tx.user.update({
            where: { id: report.userId },
            data: {
                points: { increment: pointsAwarded },
                reliabilityScore: Math.min(100, (user.reliabilityScore ?? 0) + 5),
            },
        });

        await tx.pointsLog.create({
            data: {
                userId: report.userId,
                points: pointsAwarded,
                reason: "Waste report approved by organizer",
            },
        });

        const organizerProfile = await tx.organizerProfile.findUnique({
            where: { userId: report.event.organizerId },
            select: { trustScore: true },
        });

        if (organizerProfile) {
            await tx.organizerProfile.update({
                where: { userId: report.event.organizerId },
                data: {
                    trustScore: Math.min(100, organizerProfile.trustScore + 2),
                },
            });
        } else {
            await tx.organizerProfile.create({
                data: {
                    userId: report.event.organizerId,
                    trustScore: 2,
                },
            });
        }
    });

    await Promise.allSettled([
        updateLeaderboard(report.userId),
        evaluateBadges(report.userId),
    ]);
    revalidatePath("/dashboard/organizer/reports");
    revalidatePath("/dashboard/impact-stats");
    revalidatePath("/dashboard/organizer/impact");

    return NextResponse.json({ success: true, pointsAwarded });
}
