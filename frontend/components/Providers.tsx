"use client";
import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SessionProvider } from "next-auth/react";
import { ToastProvider } from "./Toast";
import { RealtimeProvider } from "./Realtime";

export default function Providers({ children }: { children: React.ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: 1, staleTime: 15_000 } } }));
  return (
    // Refetching the session every 5 minutes also lets middleware rotate tokens on idle tabs.
    <SessionProvider refetchInterval={5 * 60}>
      <QueryClientProvider client={client}>
        <ToastProvider>
          <RealtimeProvider>{children}</RealtimeProvider>
        </ToastProvider>
      </QueryClientProvider>
    </SessionProvider>
  );
}
