"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

type UpcomingEvent = {
    id: string;
    title: string;
    date: string;
    status: "UPCOMING" | "ONGOING" | "COMPLETED";
};

export default function AutoStartEvents({ events }: { events: UpcomingEvent[] }) {
    const router = useRouter();
    const triggeredRef = useRef<Set<string>>(new Set());

    useEffect(() => {
        const timers: Array<ReturnType<typeof setTimeout>> = [];

        async function startEvent(eventId: string, title: string) {
            if (triggeredRef.current.has(eventId)) return;
            triggeredRef.current.add(eventId);

            try {
                const res = await fetch(`/api/events/${eventId}/start`, {
                    method: "POST",
                });
                const data = await res.json();
                if (!res.ok) {
                    throw new Error(data?.error || "Failed to auto-start event");
                }
                toast.success(`Event started: ${title}`);
                router.refresh();
            } catch (error) {
                const message =
                    error instanceof Error ? error.message : "Failed to auto-start event";
                toast.error(message);
            } finally {
                triggeredRef.current.delete(eventId);
            }
        }

        for (const event of events) {
            if (event.status !== "UPCOMING") continue;
            const msUntilStart = new Date(event.date).getTime() - Date.now();

            if (msUntilStart <= 0) {
                void startEvent(event.id, event.title);
                continue;
            }

            if (msUntilStart < 3_600_000) {
                const timer = setTimeout(() => {
                    void startEvent(event.id, event.title);
                }, msUntilStart);
                timers.push(timer);
            }
        }

        return () => {
            timers.forEach((timer) => clearTimeout(timer));
        };
    }, [events, router]);

    return null;
}
