"use client";
import { createContext, useCallback, useContext, useState } from "react";

type Kind = "info" | "success" | "error";
const ToastContext = createContext<(message: string, kind?: Kind) => void>(() => {});
export const useToast = () => useContext(ToastContext);
const colors: Record<Kind, string> = { info: "bg-slate-900", success: "bg-emerald-700", error: "bg-rose-600" };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<{ id: number; message: string; kind: Kind }[]>([]);
  const show = useCallback((message: string, kind: Kind = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t.slice(-3), { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 5000);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed bottom-4 right-4 z-50 flex max-w-[min(24rem,90vw)] flex-col gap-2">
        {toasts.map((t) => <div key={t.id} className={`${colors[t.kind]} rounded-xl px-4 py-3 text-sm text-white shadow-lg`}>{t.message}</div>)}
      </div>
    </ToastContext.Provider>
  );
}
