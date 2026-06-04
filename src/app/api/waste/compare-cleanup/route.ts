import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

function extractBase64Data(input: string) {
    if (!input) return "";
    return input.includes(",") ? input.split(",")[1] : input;
}

function fallbackCleanupScore(beforeWeight: number, afterWeight: number) {
    if (beforeWeight <= 0) return 0;
    const cleaned = ((beforeWeight - afterWeight) / beforeWeight) * 100;
    return Math.max(0, Math.min(100, Math.round(cleaned)));
}

export async function POST(request: Request) {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const body = (await request.json()) as {
            beforeImage?: string;
            afterImage?: string;
            beforeEstimatedWeightKg?: number;
            afterEstimatedWeightKg?: number;
        };

        if (!body.beforeImage || !body.afterImage) {
            return NextResponse.json(
                { error: "beforeImage and afterImage are required" },
                { status: 400 }
            );
        }

        const geminiApiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        const beforeWeight = Number(body.beforeEstimatedWeightKg ?? 0);
        const afterWeight = Number(body.afterEstimatedWeightKg ?? 0);

        if (!geminiApiKey) {
            const cleanupPercentage = fallbackCleanupScore(beforeWeight, afterWeight);
            return NextResponse.json({
                cleanupPercentage,
                reason: "Calculated from estimated before/after waste.",
                source: "fallback",
            });
        }

        const prompt = `Compare BEFORE and AFTER cleanup images from the same location.
Estimate how much of the visible waste was cleaned.
Return ONLY valid JSON:
{"cleanupPercentage":78,"reason":"short explanation"}
cleanupPercentage must be an integer 0-100.`;

        const geminiRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
            {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    contents: [
                        {
                            parts: [
                                { text: prompt },
                                {
                                    inlineData: {
                                        mimeType: "image/jpeg",
                                        data: extractBase64Data(body.beforeImage),
                                    },
                                },
                                {
                                    inlineData: {
                                        mimeType: "image/jpeg",
                                        data: extractBase64Data(body.afterImage),
                                    },
                                },
                            ],
                        },
                    ],
                    generationConfig: {
                        temperature: 0.1,
                        maxOutputTokens: 200,
                    },
                }),
            }
        );

        if (!geminiRes.ok) {
            const cleanupPercentage = fallbackCleanupScore(beforeWeight, afterWeight);
            return NextResponse.json({
                cleanupPercentage,
                reason: "AI comparison unavailable. Used estimated weights.",
                source: "fallback",
            });
        }

        const data = await geminiRes.json();
        const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
        const jsonMatch = text.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
            const cleanupPercentage = fallbackCleanupScore(beforeWeight, afterWeight);
            return NextResponse.json({
                cleanupPercentage,
                reason: "Could not parse AI response. Used estimated weights.",
                source: "fallback",
            });
        }

        const parsed = JSON.parse(jsonMatch[0]) as {
            cleanupPercentage?: number;
            reason?: string;
        };

        const cleanupPercentage = Math.max(
            0,
            Math.min(100, Math.round(Number(parsed.cleanupPercentage ?? 0)))
        );

        return NextResponse.json({
            cleanupPercentage,
            reason: parsed.reason || "Estimated by AI image comparison.",
            source: "gemini",
        });
    } catch (error) {
        console.error("Cleanup comparison failed:", error);
        return NextResponse.json(
            { error: "Failed to compare before and after images" },
            { status: 500 }
        );
    }
}
