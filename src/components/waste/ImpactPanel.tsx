"use client";

import Card from "@/components/ui/Card";

export default function ImpactPanel({
    estimatedWeightKg,
    plasticPercent,
    co2PreventedKg,
    volunteers,
}: {
    estimatedWeightKg: number;
    plasticPercent: number;
    co2PreventedKg: number;
    volunteers: number | null;
}) {
    return (
        <Card className="space-y-3">
            <h3 className="font-semibold text-gray-900">Environmental Impact</h3>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
                <Metric label="Estimated Waste" value={`${estimatedWeightKg.toFixed(2)} kg`} />
                <Metric label="Plastic Share" value={`${plasticPercent.toFixed(0)}%`} />
                <Metric label="CO₂ Prevented" value={`${co2PreventedKg.toFixed(2)} kg`} />
                <Metric
                    label="Volunteers"
                    value={typeof volunteers === "number" ? `${volunteers}` : "N/A"}
                />
            </div>
        </Card>
    );
}

function Metric({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
            <p className="text-[11px] uppercase tracking-wide text-gray-500">{label}</p>
            <p className="text-sm font-semibold text-gray-900 mt-1">{value}</p>
        </div>
    );
}
