import type { Metadata } from "next";
import ReservationTable from "@/components/ReservationTable";
import { requireRole } from "@/lib/server-auth";

export const metadata: Metadata = { title: "Reservations" };

export default async function Page() {
  await requireRole("staff", "/staff/reservations");
  return (<><h1 className="mb-5">Reservations</h1><ReservationTable /></>);
}
