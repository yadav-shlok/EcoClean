import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
    const address = req.nextUrl.searchParams.get("address")?.trim();
    const apiKey = process.env.GOOGLE_MAPS_API_KEY || process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

    if (!address) {
        return NextResponse.json({ error: "Address is required" }, { status: 400 });
    }

    if (!apiKey) {
        return NextResponse.json({ error: "Google Maps API key is not configured" }, { status: 500 });
    }

    const url = new URL("https://maps.googleapis.com/maps/api/geocode/json");
    url.searchParams.set("address", address);
    url.searchParams.set("key", apiKey);

    const res = await fetch(url, { cache: "no-store" });
    const data = await res.json();
    const result = data?.results?.[0];
    const location = result?.geometry?.location;

    if (!res.ok || data?.status !== "OK" || typeof location?.lat !== "number" || typeof location?.lng !== "number") {
        return NextResponse.json(
            { error: data?.error_message || "No geocode result found" },
            { status: 404 }
        );
    }

    return NextResponse.json({
        latitude: location.lat,
        longitude: location.lng,
        formattedAddress: result.formatted_address,
        placeId: result.place_id,
    });
}
