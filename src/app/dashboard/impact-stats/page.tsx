import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import ImpactStatsClient from "./ImpactStatsClient";

export const dynamic = "force-dynamic";

export default async function ImpactStatsPage() {
    const session = await auth();
    if (!session?.user?.id) redirect("/login");
    return <ImpactStatsClient />;
}

