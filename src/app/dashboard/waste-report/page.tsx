import { Metadata } from "next";
import WasteReportForm from "@/components/waste/WasteReportForm";

export const metadata: Metadata = {
    title: "Upload Waste Report | EcoClean",
    description: "Submit a waste collection report for AI verification.",
};

export default function WasteReportPage() {
    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-bold text-gray-900">Upload Waste Report</h1>
                <p className="text-gray-500">
                    Submit before/after evidence for AI-powered verification and points.
                </p>
            </div>

            <WasteReportForm />
        </div>
    );
}
