import type { Metadata } from "next";
import UserManager from "@/components/UserManager";
import { requireRole } from "@/lib/server-auth";

export const metadata: Metadata = { title: "Users" };

export default async function Page() {
  const { user } = await requireRole("admin", "/admin");
  return (<><h1 className="mb-5">Users and roles</h1><UserManager selfId={user.id} /></>);
}
