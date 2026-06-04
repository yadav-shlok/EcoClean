"use client";

import Card from "@/components/ui/Card";
import { Camera, Upload, X } from "lucide-react";

interface UploadCardProps {
    label: string;
    preview: string | null;
    fileName: string | null;
    onPick: () => void;
    onClear: () => void;
}

export default function BeforeAfterPreview({
    before,
    after,
}: {
    before: UploadCardProps;
    after: UploadCardProps;
}) {
    return (
        <Card>
            <h3 className="font-semibold text-gray-900 mb-4">Before & After Evidence</h3>
            <div className="grid md:grid-cols-2 gap-4">
                <UploadCard {...before} />
                <UploadCard {...after} />
            </div>
        </Card>
    );
}

function UploadCard({ label, preview, fileName, onPick, onClear }: UploadCardProps) {
    return (
        <div>
            <label className="block text-sm font-semibold text-gray-700 mb-3">{label}</label>
            {!preview ? (
                <button
                    type="button"
                    onClick={onPick}
                    className="w-full p-8 border-2 border-dashed border-gray-300 rounded-xl bg-gray-50 hover:bg-gray-100 hover:border-green-400 transition-all"
                >
                    <div className="flex flex-col items-center gap-3 text-center">
                        <div className="h-12 w-12 rounded-full bg-green-100 text-green-600 flex items-center justify-center">
                            <Upload size={24} />
                        </div>
                        <p className="text-sm font-medium text-gray-700">Click to upload image</p>
                        <p className="text-xs text-gray-400">JPG, PNG, WEBP up to 10MB</p>
                    </div>
                </button>
            ) : (
                <div className="relative">
                    <img
                        src={preview}
                        alt={label}
                        className="w-full h-56 object-cover rounded-xl border border-gray-200"
                    />
                    <button
                        type="button"
                        onClick={onClear}
                        className="absolute top-3 right-3 h-8 w-8 bg-black/60 hover:bg-black/80 text-white rounded-full flex items-center justify-center transition-colors"
                    >
                        <X size={16} />
                    </button>
                    {fileName && (
                        <div className="absolute bottom-3 left-3 bg-black/60 text-white text-xs px-3 py-1.5 rounded-full inline-flex items-center gap-1.5">
                            <Camera size={12} />
                            {fileName}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
