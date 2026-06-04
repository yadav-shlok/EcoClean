"use client";

import Card from "@/components/ui/Card";

const STEPS = [
    { id: "upload", label: "📷 Image Upload" },
    { id: "detection", label: "🧠 AI Detection (YOLO-like)" },
    { id: "extraction", label: "📊 Data Extraction" },
    { id: "validation", label: "✅ Validation" },
    { id: "impact", label: "🌱 Impact Update" },
    { id: "rewards", label: "🏆 Rewards & Leaderboard" },
] as const;

type StepId = (typeof STEPS)[number]["id"];

export default function StepFlow({ currentStep }: { currentStep: StepId }) {
    const activeIndex = STEPS.findIndex((step) => step.id === currentStep);

    return (
        <Card className="space-y-3">
            <h3 className="font-semibold text-gray-900">How YOLOv8 Powers EcoClean</h3>
            <div className="grid gap-2 md:grid-cols-3 lg:grid-cols-6">
                {STEPS.map((step, index) => {
                    const isActive = index === activeIndex;
                    const isCompleted = index < activeIndex;
                    return (
                        <div
                            key={step.id}
                            className={`rounded-lg border px-3 py-2 text-xs font-medium transition-all duration-300 ${
                                isActive
                                    ? "border-green-500 bg-green-50 text-green-700 shadow-sm"
                                    : isCompleted
                                        ? "border-blue-300 bg-blue-50 text-blue-700"
                                        : "border-gray-200 bg-gray-50 text-gray-500"
                            }`}
                        >
                            {step.label}
                        </div>
                    );
                })}
            </div>
        </Card>
    );
}
