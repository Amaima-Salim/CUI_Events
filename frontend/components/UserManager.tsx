"use client";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Pager, Skeleton } from "./ui";
import { useToast } from "./Toast";
import { request } from "@/lib/client";
import type { Page, Role, User } from "@/lib/types";

export default function UserManager({ selfId }: { selfId: string }) {
  const [page, setPage] = useState(1);
  const toast = useToast();
  const queryClient = useQueryClient();
  const list = useQuery({ queryKey: ["users", page], queryFn: () => request<Page<User>>(`users?page=${page}&limit=20`) });
  const change = useMutation({
    mutationFn: ({ user, role }: { user: User; role: Role }) => request(`users/${user.id}/role`, "PATCH", { role }),
    onSuccess: () => toast("Role updated. The user must log in again.", "success"),
    onError: (e) => toast(e.message, "error"),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["users"] }),
  });
  if (list.isPending) return <Skeleton />;
  if (list.isError) return <p role="alert" className="alert">{list.error.message}</p>;
  return (
    <>
      <div className="card overflow-x-auto p-0">
        <table className="table">
          <thead><tr><th>Name</th><th>Username</th><th>Email</th><th>Role</th></tr></thead>
          <tbody>
            {list.data.data.map((u) => (
              <tr key={u.id}>
                <td className="font-medium">{u.name}</td><td>{u.username}</td><td>{u.email}</td>
                <td>
                  <select className="input mt-0 w-32" aria-label={`Role of ${u.name}`} value={u.role} disabled={u.id === selfId || change.isPending}
                    onChange={(e) => change.mutate({ user: u, role: e.target.value as Role })}>
                    <option>student</option><option>staff</option><option>admin</option>
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={page} totalPages={list.data.meta.totalPages} onPage={setPage} />
    </>
  );
}
