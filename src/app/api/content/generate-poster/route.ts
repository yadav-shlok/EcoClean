import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";

interface PosterTheme {
    name: string;
    primary: string;
    accent: string;
    background: string;
    promptHint: string;
}

const POSTER_THEMES: Record<string, PosterTheme> = {
    "Eco Green": {
        name: "Eco Green",
        primary: "#2D6A4F",
        accent: "#74C69D",
        background: "#F0FFF4",
        promptHint: "fresh eco green palette, botanical details, clean community action",
    },
    "Ocean Blue": {
        name: "Ocean Blue",
        primary: "#1A6B8A",
        accent: "#56CFE1",
        background: "#E0F7FA",
        promptHint: "coastal ocean blue palette, water cleanup motifs, crisp modern energy",
    },
    "Sunset Orange": {
        name: "Sunset Orange",
        primary: "#E85D04",
        accent: "#FFBA08",
        background: "#FFF3E0",
        promptHint: "warm sunset orange palette, energetic volunteer campaign feel",
    },
    "Dark Earth": {
        name: "Dark Earth",
        primary: "#3D2B1F",
        accent: "#A0522D",
        background: "#1C1C1C",
        promptHint: "dark earth palette, premium editorial look, warm soil and wood accents",
    },
    "Blossom Pink": {
        name: "Blossom Pink",
        primary: "#C9184A",
        accent: "#FF85A1",
        background: "#FFF0F3",
        promptHint: "soft blossom pink palette, optimistic community care, friendly visual tone",
    },
    "Clean Minimal": {
        name: "Clean Minimal",
        primary: "#111827",
        accent: "#6366F1",
        background: "#FFFFFF",
        promptHint: "clean minimal palette, sharp typography, lots of white space",
    },
};

export async function POST(request: NextRequest) {
    const session = await auth();
    if (!session?.user?.id) {
        return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }
    if (session.user.role !== "ORGANIZER" && session.user.role !== "ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    try {
        const { title, dateTime, location, shortDescription, theme, themePalette } = await request.json();
        if (!title || !dateTime || !location || !shortDescription || !theme) {
            return NextResponse.json(
                { error: "title, dateTime, location, shortDescription, and theme are required" },
                { status: 400 }
            );
        }

        const formattedDate = new Date(dateTime).toLocaleString("en-IN", {
            weekday: "short",
            day: "2-digit",
            month: "short",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit",
            });

        const themeStyle = resolveTheme(theme, themePalette);

        const prompt = [
            "Create a modern square event poster design for an environmental community cleanup campaign.",
            "Poster must look polished and social-media ready.",
            `Theme: ${themeStyle.name}.`,
            `Use this exact colour palette: primary ${themeStyle.primary}, accent ${themeStyle.accent}, background ${themeStyle.background}.`,
            `Theme direction: ${themeStyle.promptHint}.`,
            "Layout instructions:",
            `- Large bold headline text: "${title}"`,
            `- Secondary text for date/time: "${formattedDate}"`,
            `- Secondary text for location: "${location}"`,
            `- Short callout text: "${shortDescription}"`,
            "- Include eco visuals: greenery, clean city/shoreline/park aesthetics, recycling and community volunteer symbolism.",
            "- Use clean typography hierarchy, modern spacing, and high readability.",
            "- Keep composition balanced with title clearly readable and not cropped.",
            "- Include subtle decorative icons/shapes that support sustainability messaging.",
            "- No brand logos, no watermarks, no gibberish text.",
        ].join("\n");

        const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
        if (apiKey) {
            const generated = await tryGenerateImagenPoster(apiKey, prompt);
            if (generated.imageUrl) {
                return NextResponse.json({
                    imageUrl: generated.imageUrl,
                    source: "imagen",
                    model: generated.model,
                });
            }

            console.error("AI poster generation failed; returning HTML fallback:", generated.error);
            return NextResponse.json({
                imageUrl: null,
                source: "html-fallback",
                fallbackHtml: buildPosterHtml({
                    title,
                    formattedDate,
                    location,
                    shortDescription,
                    theme: themeStyle,
                }),
                fallbackReason: generated.error,
            });
        }

        const fallbackReason = "GOOGLE_GENERATIVE_AI_API_KEY is not configured";
        console.error("AI poster generation skipped:", fallbackReason);
        return NextResponse.json({
            imageUrl: null,
            source: "html-fallback",
            fallbackHtml: buildPosterHtml({
                title,
                formattedDate,
                location,
                shortDescription,
                theme: themeStyle,
            }),
            fallbackReason,
        });
    } catch (error) {
        console.error("Poster generation error:", error);
        return NextResponse.json(
            { error: "Failed to generate poster" },
            { status: 500 }
        );
    }
}

function resolveTheme(theme: string, themePalette?: Partial<PosterTheme>): PosterTheme {
    const knownTheme = POSTER_THEMES[theme] || POSTER_THEMES["Eco Green"];
    return {
        ...knownTheme,
        primary: sanitizeHex(themePalette?.primary) || knownTheme.primary,
        accent: sanitizeHex(themePalette?.accent) || knownTheme.accent,
        background: sanitizeHex(themePalette?.background) || knownTheme.background,
    };
}

function sanitizeHex(value?: string) {
    if (!value) return null;
    return /^#[0-9a-f]{6}$/i.test(value) ? value : null;
}

async function tryGenerateImagenPoster(apiKey: string, prompt: string) {
    const listedModels = await listImagenModels(apiKey);
    const models = listedModels.length > 0
        ? listedModels
        : ["imagen-3.0-generate-002", "imagen-4.0-generate-001"];
    const errors: string[] = [];

    for (const model of models) {
        try {
            const res = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/${model}:predict?key=${apiKey}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        instances: [{ prompt }],
                        parameters: {
                            sampleCount: 1,
                            aspectRatio: "1:1",
                            personGeneration: "allow_adult",
                        },
                    }),
                }
            );

            const data = await res.json();
            if (!res.ok) {
                const message = data?.error?.message || JSON.stringify(data);
                errors.push(`${model}: ${message}`);
                continue;
            }

            const prediction = data?.predictions?.[0];
            const base64 = prediction?.bytesBase64Encoded || prediction?.image?.bytesBase64Encoded;
            if (base64) {
                return {
                    imageUrl: `data:image/png;base64,${base64}`,
                    model,
                    error: null,
                };
            }

            errors.push(`${model}: no image bytes returned`);
        } catch (error) {
            errors.push(`${model}: ${error instanceof Error ? error.message : "unknown error"}`);
        }
    }

    return {
        imageUrl: null,
        model: null,
        error: errors.join(" | "),
    };
}

async function listImagenModels(apiKey: string) {
    try {
        const res = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`
        );
        if (!res.ok) return [];
        const data = await res.json();
        const models = Array.isArray(data?.models) ? data.models : [];
        return models
            .map((model: { name?: string; supportedGenerationMethods?: string[] }) => {
                const name = model.name?.replace("models/", "");
                const supportsPredict = model.supportedGenerationMethods?.includes("predict");
                if (!name || !supportsPredict || !name.includes("imagen")) return null;
                return name;
            })
            .filter((name: string | null): name is string => Boolean(name));
    } catch {
        return [];
    }
}

function buildPosterHtml({
    title,
    formattedDate,
    location,
    shortDescription,
    theme,
}: {
    title: string;
    formattedDate: string;
    location: string;
    shortDescription: string;
    theme: PosterTheme;
}) {
    const safeTitle = escapeHtml(title);
    const safeDate = escapeHtml(formattedDate);
    const safeLocation = escapeHtml(location);
    const safeDescription = escapeHtml(shortDescription);
    const dark = theme.background.toLowerCase() === "#1c1c1c";
    const textColor = dark ? "#F9FAFB" : theme.primary;
    const mutedColor = dark ? "#E5E7EB" : "#374151";

    return `
<div style="width:1080px;height:1080px;background:${theme.background};color:${textColor};font-family:Inter,Arial,sans-serif;position:relative;overflow:hidden;display:flex;flex-direction:column;padding:76px;border-radius:32px;box-sizing:border-box;">
  <div style="position:absolute;right:-180px;top:-180px;width:520px;height:520px;border-radius:999px;background:${theme.accent};opacity:.26;"></div>
  <div style="position:absolute;left:-160px;bottom:-160px;width:440px;height:440px;border-radius:999px;background:${theme.primary};opacity:.16;"></div>
  <div style="position:relative;z-index:1;display:flex;justify-content:space-between;align-items:center;margin-bottom:80px;">
    <div style="font-size:34px;font-weight:900;letter-spacing:.12em;text-transform:uppercase;color:${theme.accent};">EcoClean</div>
    <div style="border:3px solid ${theme.accent};border-radius:999px;padding:16px 24px;font-size:24px;font-weight:800;">Cleanup Drive</div>
  </div>
  <div style="position:relative;z-index:1;flex:1;display:flex;flex-direction:column;justify-content:center;">
    <div style="font-size:104px;line-height:.95;font-weight:950;letter-spacing:-2px;max-width:860px;">${safeTitle}</div>
    <div style="height:12px;width:260px;background:${theme.accent};border-radius:999px;margin:42px 0;"></div>
    <div style="font-size:34px;line-height:1.35;color:${mutedColor};max-width:820px;font-weight:650;">${safeDescription}</div>
  </div>
  <div style="position:relative;z-index:1;display:grid;grid-template-columns:1fr;gap:22px;margin-top:70px;">
    <div style="background:${dark ? "rgba(255,255,255,.1)" : "rgba(255,255,255,.72)"};border:2px solid ${theme.accent};border-radius:28px;padding:26px 30px;font-size:30px;font-weight:850;">${safeDate}</div>
    <div style="background:${theme.primary};color:#fff;border-radius:28px;padding:28px 30px;font-size:34px;font-weight:900;">${safeLocation}</div>
  </div>
</div>`.trim();
}

function escapeHtml(value: string) {
    return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}
