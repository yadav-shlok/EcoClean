import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";

export async function PATCH(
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

    const event = await prisma.event.findUnique({
        where: { id: params.id },
        select: { id: true, organizerId: true },
    });

    if (!event) {
        return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    const canEdit = session.user.role === "ADMIN" || session.user.id === event.organizerId;
    if (!canEdit) {
        return NextResponse.json(
            { error: "Unauthorized to edit this event" },
            { status: 403 }
        );
    }

    try {
        const body = await request.json();
        const {
            title,
            description,
            date,
            wasteGoalKg,
            location,
            latitude,
            longitude,
        } = body as {
            title?: string;
            description?: string;
            date?: string;
            wasteGoalKg?: number | string;
            location?: string;
            latitude?: number;
            longitude?: number;
        };

        if (!title || !description || !date || !location || !wasteGoalKg) {
            return NextResponse.json(
                { error: "Missing required fields" },
                { status: 400 }
            );
        }

        const parsedWasteGoal = Number(wasteGoalKg);
        if (!Number.isFinite(parsedWasteGoal) || parsedWasteGoal <= 0) {
            return NextResponse.json(
                { error: "wasteGoalKg must be a positive number" },
                { status: 400 }
            );
        }

        const updatedEvent = await prisma.event.update({
            where: { id: params.id },
            data: {
                title,
                description,
                date: new Date(date),
                wasteGoalKg: parsedWasteGoal,
                location,
                latitude: typeof latitude === "number" ? latitude : 0,
                longitude: typeof longitude === "number" ? longitude : 0,
            },
        });

        return NextResponse.json({ event: updatedEvent });
    } catch (error) {
        console.error("Event update error:", error);
        return NextResponse.json(
            { error: "Failed to update event" },
            { status: 500 }
        );
    }
}
