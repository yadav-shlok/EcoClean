import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";

export async function POST(
    _request: NextRequest,
    { params }: { params: { id: string } }
) {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const eventId = params.id;
    const event = await prisma.event.findUnique({
        where: { id: eventId },
        select: { id: true, organizerId: true, status: true, date: true },
    });

    if (!event) {
        return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (event.organizerId !== session.user.id && session.user.role !== "ADMIN") {
        return NextResponse.json(
            { error: "Only the organizer or admin can start this event" },
            { status: 403 }
        );
    }

    if (event.status !== "UPCOMING") {
        return NextResponse.json(
            { error: `Event cannot be started from ${event.status} status` },
            { status: 400 }
        );
    }

    if (event.date.getTime() > Date.now()) {
        return NextResponse.json(
            { error: "Event cannot start before its scheduled date/time" },
            { status: 400 }
        );
    }

    try {
        const updated = await prisma.event.update({
            where: { id: eventId },
            data: { status: "ONGOING" },
        });

        return NextResponse.json(updated);
    } catch (error) {
        console.error("Failed to auto-start event:", error);
        return NextResponse.json(
            { error: "Failed to start event" },
            { status: 500 }
        );
    }
}
