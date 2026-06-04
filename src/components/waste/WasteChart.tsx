"use client";

import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";

type Row = { category: string; count: number; percentage: number };

export default function WasteChart({
    rows,
    categoryColors,
}: {
    rows: Row[];
    categoryColors: Record<string, string>;
}) {
    return (
        <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                    <Pie
                        data={rows}
                        dataKey="count"
                        nameKey="category"
                        innerRadius={52}
                        outerRadius={82}
                        paddingAngle={2}
                    >
                        {rows.map((row) => (
                            <Cell
                                key={row.category}
                                fill={categoryColors[row.category.toLowerCase()] || "#9ca3af"}
                            />
                        ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => [`${value}`, "Detections"]} />
                </PieChart>
            </ResponsiveContainer>
        </div>
    );
}
