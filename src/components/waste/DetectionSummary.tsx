"use client";

import Card from "@/components/ui/Card";

type Row = { category: string; count: number; percentage: number };

export default function DetectionSummary({
    totalObjects,
    processingTimeMs,
    resolution,
    rows,
    categoryColors,
}: {
    totalObjects: number;
    processingTimeMs: number;
    resolution: string;
    rows: Row[];
    categoryColors: Record<string, string>;
}) {
    return (
        <Card className="space-y-4">
            <h3 className="font-semibold text-gray-900">Detection Summary</h3>
            <div className="grid grid-cols-3 gap-2">
                <Metric label="Objects" value={`${totalObjects}`} />
                <Metric label="Time" value={`${processingTimeMs}ms`} />
                <Metric label="Resolution" value={resolution} />
            </div>

            <div>
                <h4 className="text-sm font-semibold text-gray-800 mb-2">Category Distribution</h4>
                <div className="overflow-hidden rounded-lg border border-gray-200">
                    <table className="w-full text-sm">
                        <thead className="bg-gray-50 text-gray-600">
                            <tr>
                                <th className="text-left px-3 py-2">Category</th>
                                <th className="text-right px-3 py-2">Count</th>
                                <th className="text-right px-3 py-2">%</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((row) => (
                                <tr key={row.category} className="border-t border-gray-100">
                                    <td className="px-3 py-2">
                                        <span className="inline-flex items-center gap-2">
                                            <span
                                                className="h-2.5 w-2.5 rounded-full"
                                                style={{
                                                    backgroundColor:
                                                        categoryColors[row.category.toLowerCase()] || "#9ca3af",
                                                }}
                                            />
                                            {row.category}
                                        </span>
                                    </td>
                                    <td className="text-right px-3 py-2">{row.count}</td>
                                    <td className="text-right px-3 py-2">{row.percentage.toFixed(0)}%</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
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
