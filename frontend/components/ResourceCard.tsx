import Link from "next/link";
import { Clock3, MapPin } from "lucide-react";
import LiveSeats from "./LiveSeats";
import Save from "./Bookmark";
import { formatDate, formatTime } from "@/lib/format";
import type { EventItem } from "@/lib/types";

export default function ResourceCard({event:e}:{event:EventItem}) {
  const [weekday,day,month,year]=formatDate(e.startsAt).split(/[, ]+/);
  return <article className="card listing">
    <div className="flex items-center gap-4">
      <time className="dateblock" dateTime={e.startsAt}>{month}<strong>{day}</strong></time>
      <div className="flex-1"><p className="kicker">{e.category}</p><span className="text-sm text-slate-500">{weekday}, {year}</span></div>
      <Save id={e.id} title={e.title}/>
    </div>
    <h2 className="my-4 text-xl leading-tight"><Link className="hover:underline" href={'/resources/'+e.id}>{e.title}</Link></h2>
    <div className="mt-auto space-y-2 text-sm text-slate-600">
      <p className="flex items-center gap-2"><Clock3 size={16}/>{formatTime(e.startsAt)} – {formatTime(e.endsAt)}</p>
      <p className="flex items-center gap-2"><MapPin size={16}/>{e.venue}</p>
    </div>
    <div className="mt-5 border-t border-slate-200 pt-4"><LiveSeats eventId={e.id} seatsLeft={e.seatsLeft} capacity={e.capacity}/></div>
  </article>;
}
