"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { CalendarPlus } from "lucide-react";
import { Modal, StatusBadge } from "./ui";
import { formatDate, formatTime } from "@/lib/format";
import type { Reservation } from "@/lib/types";

function downloadCalendar(r: Reservation) {
  const e = r.event!;
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const clean = (s: string) => s.replace(/([,;\\])/g, "\\$1").replace(/\n/g, "\\n");
  const ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//CUI Events//EN", "BEGIN:VEVENT", `UID:${r.id}@cui-events`,
    `DTSTAMP:${stamp(r.createdAt)}`, `DTSTART:${stamp(e.startsAt)}`, `DTEND:${stamp(e.endsAt)}`,
    `SUMMARY:${clean(e.title)}`, `LOCATION:${clean(e.venue)}`, `DESCRIPTION:Ticket ${r.code}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
  link.download = `${r.code}.ics`;
  link.click();
  URL.revokeObjectURL(link.href);
}

export default function Ticket({ reservation: r, onClose }: { reservation: Reservation; onClose: () => void }) {
  const [qr, setQr] = useState("");
  useEffect(() => { void QRCode.toDataURL(r.code, { width: 220, margin: 1 }).then(setQr); }, [r.code]);
  return (
    <Modal title="Your ticket" onClose={onClose}>
      <div className="text-center">
        <p className="text-lg font-semibold">{r.event?.title}</p>
        {r.event && <p className="text-sm text-slate-500">{formatDate(r.event.startsAt)}, {formatTime(r.event.startsAt)} | {r.event.venue}</p>}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {qr && <img src={qr} alt={`QR code for ${r.code}`} className="mx-auto my-3" />}
        <p className="font-mono text-2xl font-bold tracking-widest">{r.code}</p>
        <p className="my-2 text-sm">{r.seats} seat{r.seats > 1 ? "s" : ""} <StatusBadge status={r.status} /></p>
        <button className="btn btn-secondary mt-2" onClick={() => downloadCalendar(r)}><CalendarPlus size={16} />Add to calendar</button>
      </div>
    </Modal>
  );
}
