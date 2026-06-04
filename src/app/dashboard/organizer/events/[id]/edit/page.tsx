import { auth } from "@/lib/auth";
import prisma from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import EditEventForm from "./EditEventForm";

export default async function EditEventPage({
    params,
}: {
    params: { id: string };
}) {
    const session = await auth();
    if (!session?.user?.id) {
        redirect("/login");
    }
    if (session.user.role !== "ORGANIZER" && session.user.role !== "ADMIN") {
        redirect("/dashboard");
    }

    const event = await prisma.event.findUnique({
        where: { id: params.id },
        select: {
            id: true,
            organizerId: true,
            title: true,
            description: true,
            date: true,
            wasteGoalKg: true,
            location: true,
            latitude: true,
            longitude: true,
            status: true,
        },
    });

    if (!event) {
        notFound();
    }

    const canEdit = session.user.role === "ADMIN" || session.user.id === event.organizerId;
    if (!canEdit) {
        redirect("/dashboard/organizer");
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Edit Event</h1>
                <p className="text-sm text-gray-500 mt-1">
                    Update event details and location for participants.
                </p>
            </div>
            <EditEventForm
                event={{
                    id: event.id,
                    title: event.title,
                    description: event.description,
                    date: event.date.toISOString(),
                    wasteGoalKg: event.wasteGoalKg,
                    location: event.location,
                    latitude: event.latitude,
                    longitude: event.longitude,
                    status: event.status,
                }}
            />
        </div>
    );
}
