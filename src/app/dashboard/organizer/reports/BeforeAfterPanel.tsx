"use client";

import { useState } from "react";
import { Camera, ChevronDown, ChevronUp } from "lucide-react";

interface BeforeAfterPanelProps {
    beforeImage: string | null;
    afterImage: string | null;
    eventTitle: string;
}

export default function BeforeAfterPanel({
    beforeImage,
    afterImage,
    eventTitle,
}: BeforeAfterPanelProps) {
    const [expanded, setExpanded] = useState(true);

    return (
        <div className="mt-4 rounded-xl border border-gray-200 bg-white">
            <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="w-full flex items-center justify-between px-4 py-3 text-sm font-semibold text-gray-800"
            >
                <span>📎 Image Evidence</span>
                {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {expanded && (
                <div className="px-4 pb-4">
                    <div className="relative grid md:grid-cols-2 gap-3">
                        <span className="hidden md:flex absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 h-8 w-8 rounded-full border border-gray-200 bg-white text-[10px] font-bold text-gray-500 items-center justify-center">
                            VS
                        </span>
                        <ImageColumn
                            title="Before Cleanup"
                            emoji="📷"
                            colorClass="bg-amber-100 text-amber-700"
                            imageUrl={beforeImage}
                            eventTitle={eventTitle}
                        />
                        <ImageColumn
                            title="After Cleanup"
                            emoji="📸"
                            colorClass="bg-green-100 text-green-700"
                            imageUrl={afterImage}
                            eventTitle={eventTitle}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}

function ImageColumn({
    title,
    emoji,
    colorClass,
    imageUrl,
    eventTitle,
}: {
    title: string;
    emoji: string;
    colorClass: string;
    imageUrl: string | null;
    eventTitle: string;
}) {
    return (
        <div className="rounded-xl border border-gray-200 p-3 bg-gray-50">
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold ${colorClass}`}>
                <span aria-hidden="true">{emoji}</span>
                {title}
            </span>
            {imageUrl ? (
                <img
                    src={imageUrl}
                    alt={`${title} for ${eventTitle}`}
                    className="mt-3 h-48 w-full rounded-lg object-cover border border-gray-200"
                />
            ) : (
                <div className="mt-3 h-48 w-full rounded-lg border border-dashed border-gray-300 bg-white flex flex-col items-center justify-center text-gray-400">
                    <Camera size={20} className="mb-2" />
                    <p className="text-xs">No image uploaded</p>
                </div>
            )}
        </div>
    );
}
