"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useSession } from "next-auth/react";
import { useToast } from "@/components/Toast";
import { request } from "./client";
import type { EventItem, Page, Reservation } from "./types";

export const mineKey = (userId?: string) => ["reservations", "mine", userId] as const;
type NewReservation = { event: EventItem; seats: number };

/** Optimistic create: shown immediately, rolled back if the API refuses (for example 409). */
export function useCreateReservation() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const key = mineKey(useSession().data?.user?.id);
  return useMutation({
    mutationFn: ({ event, seats }: NewReservation) =>
      request<Reservation>("reservations", "POST", { eventId: event.id, seats },
        { "idempotency-key": `${Date.now()}-${Math.random().toString(36).slice(2)}` }),
    onMutate: async ({ event, seats }) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Page<Reservation>>(key);
      if (previous) {
        const temp: Reservation = {
          id: `temp-${Date.now()}`, code: "Saving...", seats, status: "pending", eventId: event.id, userId: "",
          event, createdAt: new Date().toISOString(),
        };
        queryClient.setQueryData(key, { ...previous, data: [temp, ...previous.data] });
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(key, context.previous);
    },
    onSuccess: (r) => toast(`Seat reserved. Your code is ${r.code}`, "success"),
    onSettled: (_d, _e, { event }) => Promise.all([
      queryClient.invalidateQueries({ queryKey: ["reservations"] }),
      queryClient.invalidateQueries({ queryKey: ["seats", event.id] }),
      queryClient.invalidateQueries({ queryKey: ["events"] }),
    ]),
  });
}
