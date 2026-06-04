"use client";

import {
    PieChart,
    Pie,
    Cell,
    Tooltip,
    ResponsiveContainer,
    Legend,
} from "recharts";

const COLORS_BY_CATEGORY: Record<string, string> = {
    "Plastic Bottles": "#ef4444",
    "Plastic Bags": "#3b82f6",
    "Food Wrappers": "#eab308",
    "Metal Cans": "#8b5cf6",
    "Glass Bottles": "#22c55e",
    Foam: "#f97316",
    Paper: "#ec4899",
};

interface WasteBreakdownChartProps {
    data: { name: string; value: number }[];
}

export default function WasteBreakdownChart({ data }: WasteBreakdownChartProps) {
    if (!data || data.length === 0) {
        return (
            <div className="flex items-center justify-center h-72 text-gray-400 text-sm">
                No waste data available yet
            </div>
        );
    }

    return (
        <ResponsiveContainer width="100%" height={320}>
            <PieChart>
                <Pie
                    data={data}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={120}
                    paddingAngle={3}
                    dataKey="value"
                    nameKey="name"
                    strokeWidth={2}
                    stroke="#fff"
                >
                    {data.map((entry, index) => (
                        <Cell
                            key={`cell-${index}`}
                            fill={COLORS_BY_CATEGORY[entry.name] || "#64748b"}
                        />
                    ))}
                </Pie>
                <Tooltip
                    contentStyle={{
                        borderRadius: "12px",
                        border: "1px solid #e5e7eb",
                        boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
                    }}
                    formatter={(value: number) => [`${value} kg`, "Weight"]}
                />
                <Legend
                    verticalAlign="bottom"
                    iconType="circle"
                    iconSize={10}
                    wrapperStyle={{ fontSize: "13px", marginTop: "8px" }}
                />
            </PieChart>
        </ResponsiveContainer>
    );
}
