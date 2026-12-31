import type { Metadata } from "next";
import EventManager from "@/components/EventManager";
import { requireRole } from "@/lib/server-auth";

export const metadata: Metadata = { title: "Manage events" };

export default async function Page() {
  await requireRole("staff", "/staff/events");
  return (<><h1 className="mb-5">Manage events</h1><EventManager /></>);
}
