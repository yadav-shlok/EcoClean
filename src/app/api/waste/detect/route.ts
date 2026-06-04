import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

const WASTE_DETECTION_PROMPT = `Analyze this image and identify waste types present. Classify each detected item into one or more of these categories: plastic, glass, metal, paper, organic, textile, electronic, other. 
Also estimate the total weight of the waste shown in the image in kilograms based on visual cues (volume, density of materials).

Return ONLY valid JSON in this exact format, no other text:
{"types": ["plastic", "glass"], "confidence": {"plastic": 0.92, "glass": 0.78}, "estimatedWeightKg": 1.5}

The confidence values should be between 0 and 1. Only include types you actually detect in the image.`;

export async function POST(request: Request) {
    const session = await auth();
    if (!session?.user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const startedAt = Date.now();
        const body = await request.json();
        const { image } = body; // base64 encoded image

        if (!image) {
            return NextResponse.json(
                { error: "No image provided" },
                { status: 400 }
            );
        }

        // ── Strategy 1: Google Gemini Vision (Direct REST API) ──
        const geminiApiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;

        if (geminiApiKey) {
            try {
                // Strip data URL prefix to get raw base64
                const rawBase64 = image.includes(",")
                    ? image.split(",")[1]
                    : image;

                const geminiResponse = await fetch(
                    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                        },
                        body: JSON.stringify({
                            contents: [
                                {
                                    parts: [
                                        { text: WASTE_DETECTION_PROMPT },
                                        {
                                            inlineData: {
                                                mimeType: "image/jpeg",
                                                data: rawBase64,
                                            },
                                        },
                                    ],
                                },
                            ],
                            generationConfig: {
                                temperature: 0.1,
                                maxOutputTokens: 300,
                            },
                        }),
                    }
                );

                if (geminiResponse.ok) {
                    const geminiData = await geminiResponse.json();
                    const text = geminiData.candidates?.[0]?.content?.parts?.[0]?.text || "";

                    const jsonMatch = text.match(/\{[\s\S]*\}/);
                    if (jsonMatch) {
                        const parsed = JSON.parse(jsonMatch[0]);
                        return NextResponse.json(
                            shapeDetectionResponse(
                                parsed.types || ["other"],
                                parsed.confidence || { other: 0.5 },
                                parsed.estimatedWeightKg || null,
                                "gemini",
                                Date.now() - startedAt
                            )
                        );
                    }
                } else {
                    console.warn("Gemini REST API error:", await geminiResponse.text());
                }
            } catch (err) {
                console.warn("Gemini Vision API failed, falling back:", err);
            }
        }

        // ── Strategy 2: Try Roboflow / YOLOv8 inference API ──
        const roboflowApiKey = process.env.ROBOFLOW_API_KEY;
        const roboflowModelEndpoint = process.env.ROBOFLOW_MODEL_ENDPOINT;

        if (roboflowApiKey && roboflowModelEndpoint) {
            try {
                const roboflowResponse = await fetch(roboflowModelEndpoint, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/x-www-form-urlencoded",
                    },
                    body: new URLSearchParams({
                        api_key: roboflowApiKey,
                        image: image,
                    }),
                });

                if (roboflowResponse.ok) {
                    const data = await roboflowResponse.json();
                    const types: string[] = [];
                    const confidence: Record<string, number> = {};

                    if (data.predictions && Array.isArray(data.predictions)) {
                        data.predictions.forEach(
                            (pred: { class: string; confidence: number }) => {
                                const wasteType = pred.class.toLowerCase();
                                if (!types.includes(wasteType)) {
                                    types.push(wasteType);
                                    confidence[wasteType] =
                                        Math.round(pred.confidence * 100) / 100;
                                }
                            }
                        );
                    }

                    return NextResponse.json(
                        shapeDetectionResponse(
                            types.length > 0 ? types : ["other"],
                            Object.keys(confidence).length > 0
                                ? confidence
                                : { other: 0.5 },
                            null,
                            "roboflow",
                            Date.now() - startedAt
                        )
                    );
                }
            } catch (err) {
                console.warn(
                    "Roboflow API failed, falling back to OpenAI:",
                    err
                );
            }
        }

        // ── Strategy 3: OpenAI GPT-4o Vision ──
        const openaiKey = process.env.OPENAI_API_KEY;

        if (!openaiKey) {
            // ── Strategy 4: Simulated detection (no API keys available) ──
            const simulated = simulateDetection();
            return NextResponse.json(
                shapeDetectionResponse(
                    simulated.types,
                    simulated.confidence,
                    simulated.estimatedWeightKg,
                    simulated.source,
                    Date.now() - startedAt
                )
            );
        }

        const openaiResponse = await fetch(
            "https://api.openai.com/v1/chat/completions",
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${openaiKey}`,
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    model: "gpt-4o",
                    messages: [
                        {
                            role: "user",
                            content: [
                                {
                                    type: "text",
                                    text: WASTE_DETECTION_PROMPT,
                                },
                                {
                                    type: "image_url",
                                    image_url: {
                                        url: image.startsWith("data:")
                                            ? image
                                            : `data:image/jpeg;base64,${image}`,
                                        detail: "low",
                                    },
                                },
                            ],
                        },
                    ],
                    max_tokens: 300,
                    temperature: 0.1,
                }),
            }
        );

        if (!openaiResponse.ok) {
            console.error("OpenAI API error:", await openaiResponse.text());
            const simulated = simulateDetection();
            return NextResponse.json(
                shapeDetectionResponse(
                    simulated.types,
                    simulated.confidence,
                    simulated.estimatedWeightKg,
                    simulated.source,
                    Date.now() - startedAt
                )
            );
        }

        const openaiData = await openaiResponse.json();
        const content = openaiData.choices?.[0]?.message?.content || "";

        try {
            const jsonMatch = content.match(/\{[\s\S]*\}/);
            if (jsonMatch) {
                const parsed = JSON.parse(jsonMatch[0]);
                return NextResponse.json(
                    shapeDetectionResponse(
                        parsed.types || ["other"],
                        parsed.confidence || { other: 0.5 },
                        parsed.estimatedWeightKg || null,
                        "openai",
                        Date.now() - startedAt
                    )
                );
            }
        } catch (parseErr) {
            console.warn("Failed to parse OpenAI response:", content);
        }

        // Fallback to simulated if parsing failed
        const simulated = simulateDetection();
        return NextResponse.json(
            shapeDetectionResponse(
                simulated.types,
                simulated.confidence,
                simulated.estimatedWeightKg,
                simulated.source,
                Date.now() - startedAt
            )
        );
    } catch (error) {
        console.error("Waste detection error:", error);
        return NextResponse.json(
            { error: "Detection failed" },
            { status: 500 }
        );
    }
}

function simulateDetection() {
    const allTypes = [
        "plastic",
        "glass",
        "metal",
        "paper",
        "organic",
        "textile",
        "other",
    ];
    const count = Math.floor(Math.random() * 3) + 1;
    const shuffled = allTypes.sort(() => 0.5 - Math.random());
    const types = shuffled.slice(0, count);
    const confidence: Record<string, number> = {};
    types.forEach((t) => {
        confidence[t] = Math.round((0.6 + Math.random() * 0.35) * 100) / 100;
    });

    // Simulate a weight between 0.5 and 5.0 kg
    const estimatedWeightKg = Math.round((0.5 + Math.random() * 4.5) * 10) / 10;

    return { types, confidence, estimatedWeightKg, source: "simulated" };
}

function shapeDetectionResponse(
    types: string[],
    confidence: Record<string, number>,
    estimatedWeightKg: number | null,
    source: string,
    processingTimeMs: number
) {
    const normalizedTypes = types.length > 0 ? types : ["other"];
    const categories = normalizedTypes.map((name) => ({
        name,
        count: 1,
        percentage: Number((100 / normalizedTypes.length).toFixed(1)),
        confidence: confidence[name] ?? 0.5,
    }));

    return {
        types: normalizedTypes,
        confidence,
        estimatedWeightKg,
        source,
        totalObjects: normalizedTypes.length,
        processingTimeMs,
        categories,
    };
}
