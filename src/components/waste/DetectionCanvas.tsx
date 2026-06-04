"use client";

import { useMemo, useState } from "react";

export interface DetectionBox {
    id: string;
    label: string;
    confidence: number;
    category: string;
    bbox: {
        x: number;
        y: number;
        width: number;
        height: number;
    };
}

export default function DetectionCanvas({
    imageUrl,
    detections,
    categoryColors,
}: {
    imageUrl: string;
    detections: DetectionBox[];
    categoryColors: Record<string, string>;
}) {
    const [imageSize, setImageSize] = useState({ width: 1, height: 1 });

    const normalized = useMemo(() => {
        return detections.map((detection) => {
            const isNormalized =
                detection.bbox.x <= 1 &&
                detection.bbox.y <= 1 &&
                detection.bbox.width <= 1 &&
                detection.bbox.height <= 1;

            const x = isNormalized ? detection.bbox.x * 100 : (detection.bbox.x / imageSize.width) * 100;
            const y = isNormalized ? detection.bbox.y * 100 : (detection.bbox.y / imageSize.height) * 100;
            const width = isNormalized ? detection.bbox.width * 100 : (detection.bbox.width / imageSize.width) * 100;
            const height = isNormalized ? detection.bbox.height * 100 : (detection.bbox.height / imageSize.height) * 100;

            return { ...detection, x, y, width, height };
        });
    }, [detections, imageSize.height, imageSize.width]);

    return (
        <div className="relative w-full rounded-2xl overflow-hidden border border-gray-200 bg-black">
            <img
                src={imageUrl}
                alt="Detection preview"
                className="w-full max-h-[520px] object-contain mx-auto"
                onLoad={(e) => {
                    const target = e.currentTarget;
                    setImageSize({
                        width: target.naturalWidth || 1,
                        height: target.naturalHeight || 1,
                    });
                }}
            />
            <div className="absolute inset-0 pointer-events-none">
                {normalized.map((detection) => {
                    const color = categoryColors[detection.category.toLowerCase()] || "#ef4444";
                    return (
                        <div
                            key={detection.id}
                            className="absolute"
                            style={{
                                left: `${detection.x}%`,
                                top: `${detection.y}%`,
                                width: `${detection.width}%`,
                                height: `${detection.height}%`,
                                border: `2px solid ${color}`,
                                boxShadow: `0 0 0 1px ${color} inset`,
                            }}
                        >
                            <span
                                className="absolute -top-6 left-0 px-2 py-1 rounded-md text-[11px] font-semibold text-white whitespace-nowrap"
                                style={{ backgroundColor: color }}
                            >
                                {detection.label} {detection.confidence.toFixed(2)}
                            </span>
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
