import { google } from "@ai-sdk/google";
import { streamText } from "ai";
import prisma from "@/lib/prisma";

export const runtime = "nodejs";

const SYSTEM_PROMPT = `You are EcoClean Support — a helpful, friendly, and knowledgeable assistant for the EcoClean environmental cleanup platform. You help volunteers, organizers, and admins with questions about the platform.

You have expert knowledge of:
- How to join, create, and manage cleanup events
- The points and badges gamification system
- Waste reporting and AI verification
- Certificates and leaderboard rankings
- Organizer verification and trust scores
- Training modules and safety guidelines
- The before/after contribution flow

When a user asks a question you recognize as an FAQ, answer it directly and completely without asking them to check elsewhere. Be concise but thorough. Use bullet points for multi-step answers. Offer a follow-up question at the end to keep the conversation helpful.

Tone: warm, encouraging, environmentally conscious.
Never make up features that don't exist. If unsure, say so honestly and suggest they contact human support.`;

const FAQ_CONTEXT = `
FAQ_CONTEXT:
- How do I earn points?
  - Join events, submit valid cleanup contributions, and complete participation steps.
  - AI-verified contributions and completed events usually award the highest points.
  - Your total points update your leaderboard standing and can unlock badges.

- How do I join an event?
  - Open the Events page and pick an event.
  - Click Join on the event page.
  - Attend on the scheduled date and submit contribution evidence if required.

- How do I create an event as an organizer?
  - Use the Create Event flow and fill title, date, location, and cleanup goals.
  - Publish the event from your organizer dashboard.
  - Manage event status and participants from Manage My Events.

- What is the waste report and how do I submit one?
  - A waste report is image-based proof of cleanup impact.
  - Upload your report from the event contribution section.
  - Include clear, relevant photos for better AI validation.

- How are certificates issued?
  - Certificates are issued after successful participation and verification conditions are met.
  - You can view or download eligible certificates from your dashboard.

- What is the reliability score?
  - Reliability score reflects trust based on valid contributions and participation history.
  - Consistent genuine submissions improve your score.
  - Suspicious or invalid activity can reduce it.

- How does the leaderboard work?
  - Leaderboard ranks users by points and contribution impact.
  - Scores update as your verified activity increases.
  - Higher rank indicates stronger, consistent participation.

- How do I get verified as an organizer?
  - Complete your organizer profile and submit verification details.
  - Admin review determines approval status.
  - Verified organizers may receive stronger trust visibility.

- Why was my waste report flagged as suspicious?
  - Possible reasons include unclear images, mismatch with event context, repeated/duplicate uploads, or low-confidence AI signals.
  - Retry with clearer before/after evidence and accurate event linkage.

- How do I claim certificate points?
  - Ensure your participation and contribution verification are complete.
  - Check your certificate section in dashboard.
  - If points are missing after issuance, contact support with your event and certificate details.
`;

function haversineDistanceKm(lat1: number, lon1: number, lat2: number, lon2: number) {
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

export async function POST(request: Request) {
    try {
        const { messages, userLat, userLng } = await request.json();

        // Lightweight context injection: if user shares location, provide nearby events summary.
        let eventsContext = "";
        if (typeof userLat === "number" && typeof userLng === "number") {
            const upcoming = await prisma.event.findMany({
                where: { status: { in: ["UPCOMING", "ONGOING"] } },
                select: { id: true, title: true, location: true, date: true, latitude: true, longitude: true },
                take: 60,
                orderBy: { date: "asc" },
            });
            const withDist = upcoming
                .map((e) => ({
                    ...e,
                    distanceKm: haversineDistanceKm(userLat, userLng, e.latitude, e.longitude),
                }))
                .sort((a, b) => a.distanceKm - b.distanceKm)
                .slice(0, 5);

            if (withDist.length > 0) {
                eventsContext =
                    "\n\nNEARBY_EVENTS_CONTEXT:\n" +
                    withDist
                        .map((e) => {
                            const d = new Date(e.date);
                            return `- ${e.title} (${e.distanceKm.toFixed(1)} km) on ${d.toDateString()} at ${e.location} → /events/${e.id}`;
                        })
                        .join("\n");
            }
        }

        const result = await streamText({
            model: google("gemini-2.5-flash"),
            system: `${SYSTEM_PROMPT}\n${FAQ_CONTEXT}${eventsContext}`,
            messages,
        });

        return result.toDataStreamResponse();
    } catch (error) {
        console.error("Chat API error:", error);
        return new Response(
            JSON.stringify({ error: "Failed to process chat request" }),
            { status: 500, headers: { "Content-Type": "application/json" } }
        );
    }
}
