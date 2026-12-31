"use client";
import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import { useToast } from "./Toast";
import type { Reservation } from "@/lib/types";

export type Connection = "off" | "connecting" | "live";
const RealtimeContext = createContext<Connection>("off");
export const useConnection = () => useContext(RealtimeContext);

export function RealtimeProvider({ children }: { children: React.ReactNode }) {
  const { data: session } = useSession();
  const userId = session?.user?.id;
  const role = session?.user?.role;
  const queryClient = useQueryClient();
  const toast = useToast();
  const router = useRouter();
  const [status, setStatus] = useState<Connection>("off");

  useEffect(() => {
    if (!userId) return setStatus("off");
    const configured = process.env.NEXT_PUBLIC_SOCKET_URL || "http://localhost:4000";
    let retry: ReturnType<typeof setTimeout>;
    let delay = 1000;
    const socket = io(configured === "same" ? window.location.origin : configured, {
      transports: ["websocket"], reconnectionDelayMax: 10_000,
      // A fresh short-lived ticket for every (re)connection.
      auth: (send) => {
        fetch("/api/backend/auth/socket-ticket", { method: "POST" })
          .then((r) => r.json()).then((body) => send({ token: body.token })).catch(() => send({}));
      },
    });
    setStatus("connecting");
    const again = () => {
      retry = setTimeout(() => socket.connect(), delay);
      delay = Math.min(delay * 2, 15_000);
    };
    socket.on("connect", () => {
      delay = 1000;
      setStatus("live");
      void queryClient.invalidateQueries(); // catch up on anything missed while offline
    });
    socket.on("disconnect", (reason) => {
      setStatus("connecting");
      if (reason === "io server disconnect") again(); // socket.io does not retry this case itself
    });
    socket.on("connect_error", () => {
      setStatus("connecting");
      if (!socket.active) again();
    });

    socket.on("seats:changed", (p: { eventId: string; seatsLeft: number; capacity: number }) => {
      queryClient.setQueryData(["seats", p.eventId], { seatsLeft: p.seatsLeft, capacity: p.capacity });
      void queryClient.invalidateQueries({ queryKey: ["events"] });
    });
    const reservationChanged = () => void queryClient.invalidateQueries({ queryKey: ["reservations"] });
    socket.on("reservation:created", (r: Reservation) => {
      reservationChanged();
      if (role !== "student") toast(`New reservation: ${r.user?.name} for ${r.event?.title}`);
    });
    socket.on("reservation:updated", (r: Reservation) => {
      reservationChanged();
      if (r.userId === userId) toast(`${r.event?.title}: your reservation is ${r.status}`, r.status === "cancelled" ? "info" : "success");
    });
    for (const name of ["event:created", "event:updated", "event:deleted"]) {
      socket.on(name, () => {
        void queryClient.invalidateQueries({ queryKey: ["events"] });
        router.refresh();
      });
    }
    return () => {
      clearTimeout(retry);
      socket.removeAllListeners();
      socket.close();
    };
  }, [userId, role, queryClient, toast, router]);

  return <RealtimeContext.Provider value={status}>{children}</RealtimeContext.Provider>;
}
