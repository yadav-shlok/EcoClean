"use server";

import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { revalidatePath } from "next/cache";
import { hashImage } from "@/lib/imageHash";

const MAX_WASTE_REPORTS_PER_USER_PER_EVENT = 1;
const EVENT_SUBMISSION_WINDOW_HOURS_BEFORE = 12;
const EVENT_SUBMISSION_WINDOW_HOURS_AFTER = 12;

export async function submitWasteReport(formData: FormData) {
    const session = await auth();
    if (!session?.user) return { error: "Not authenticated" };

    const eventId = formData.get("eventId") as string;
    const beforeImage = formData.get("beforeImage") as string;
    const afterImage = formData.get("afterImage") as string;
    const imageBase64 = formData.get("imageBase64") as string;
    const weightKg = parseFloat(formData.get("weightKg") as string);
    const cleanupPercentageRaw = formData.get("cleanupPercentage");
    const cleanupPercentage =
        cleanupPercentageRaw != null ? Number(cleanupPercentageRaw) : null;
    const detectedTypes = JSON.parse(
        (formData.get("detectedTypes") as string) || "[]"
    );

    if (!eventId || !beforeImage || !afterImage || isNaN(weightKg) || weightKg <= 0) {
        return { error: "Please fill in all required fields" };
    }

    try {
        // Server-side fraud prevention (MVP)
        // 1) Must be a participant
        const participation = await prisma.eventParticipation.findUnique({
            where: {
                userId_eventId: {
                    userId: session.user.id,
                    eventId,
                },
            },
        });
        if (!participation) {
            return { error: "You must join this event before submitting a waste report." };
        }

        // 2) Must be within the event's scheduled time window
        const event = await prisma.event.findUnique({
            where: { id: eventId },
            select: { date: true, status: true },
        });
        if (!event) {
            return { error: "Event not found." };
        }

        const now = new Date();
        const eventDate = new Date(event.date);
        const windowStart = new Date(eventDate);
        windowStart.setHours(windowStart.getHours() - EVENT_SUBMISSION_WINDOW_HOURS_BEFORE);
        const windowEnd = new Date(eventDate);
        windowEnd.setHours(windowEnd.getHours() + EVENT_SUBMISSION_WINDOW_HOURS_AFTER);

        if (now < windowStart || now > windowEnd) {
            return {
                error:
                    "Waste photo submissions are only allowed within the event time window. Please upload during the event.",
            };
        }

        // 3) Limit submissions per user per event
        const existingCount = await prisma.wasteReport.count({
            where: { eventId, userId: session.user.id },
        });
        if (existingCount >= MAX_WASTE_REPORTS_PER_USER_PER_EVENT) {
            return {
                error: `You can only submit ${MAX_WASTE_REPORTS_PER_USER_PER_EVENT} waste photo per event.`,
            };
        }

        // 4) Prevent uploading the same image twice (hash-based)
        let imageHashValue: string | null = null;
        if (imageBase64) {
            imageHashValue = hashImage(imageBase64);
            const duplicate = await prisma.wasteReport.findFirst({
                where: { imageHash: imageHashValue },
                select: { id: true },
            });
            if (duplicate) {
                return { error: "Duplicate image detected. Please upload a new photo." };
            }
        }

        // Create the waste report
        const report = await prisma.wasteReport.create({
            data: {
                eventId,
                userId: session.user.id,
                imageUrl: afterImage,
                weightKg,
                detectedWasteTypes: detectedTypes,
                ...(cleanupPercentage != null && !Number.isNaN(cleanupPercentage)
                    ? { impactScore: cleanupPercentage }
                    : {}),
                ...(imageHashValue ? { imageHash: imageHashValue } : {}),
            },
        });

        await prisma.eventGallery.createMany({
            data: [
                {
                    eventId,
                    uploadedById: session.user.id,
                    imageUrl: beforeImage,
                    caption: "Before image",
                    type: "BEFORE",
                    isApproved: false,
                },
                {
                    eventId,
                    uploadedById: session.user.id,
                    imageUrl: afterImage,
                    caption: "After image",
                    type: "AFTER",
                    isApproved: false,
                },
            ],
        });

        // Trigger fraud validation
        let validationResult = null;
        if (imageBase64) {
            try {
                const baseUrl = process.env.NEXTAUTH_URL || "http://localhost:3000";
                const response = await fetch(`${baseUrl}/api/waste/validate`, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        reportId: report.id,
                        imageBase64,
                        eventId,
                    }),
                });
                if (response.ok) {
                    validationResult = await response.json();
                }
            } catch (err) {
                console.warn("Validation API call failed:", err);
            }
        }

        // Update the user's leaderboard entry
        await prisma.leaderboard.upsert({
            where: { userId: session.user.id },
            update: {
                totalWasteKg: { increment: weightKg },
            },
            create: {
                userId: session.user.id,
                totalPoints: 0,
                totalEventsAttended: 0,
                totalWasteKg: weightKg,
                rank: 0,
            },
        });

        revalidatePath("/dashboard");
        revalidatePath("/dashboard/upload");

        return {
            success: "Waste report submitted with before & after evidence",
            reportId: report.id,
            validation: validationResult,
        };
    } catch (error) {
        console.error("Submit waste report error:", error);
        return { error: "Something went wrong" };
    }
}
