import { Suspense } from "react";
import type { Metadata } from "next";
import Dashboard from "@/components/Dashboard";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "My reservations" };

export default function DashboardPage() {
  return (
    <>
      <h1 className="mb-5">My reservations</h1>
      <Suspense fallback={<Skeleton />}><Dashboard /></Suspense>
    </>
  );
}
