"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import ResourceCard from "./ResourceCard";
import { request } from "@/lib/client";
import type { EventItem, Page } from "@/lib/types";
import { Skeleton } from "./ui";
export default function Upcoming(){
  const q=useQuery({queryKey:["events","home"],queryFn:()=>request<Page<EventItem>>("events?limit=3&from="+encodeURIComponent(new Date().toISOString()))});
  if(q.isPending) return <Skeleton rows={2}/>;
  if(q.isError) return <p>Schedule unavailable. <button className="underline" onClick={()=>q.refetch()}>Try again</button></p>;
  return q.data.data.length ? <div className="grid gap-4 md:grid-cols-3">{q.data.data.map(event=><ResourceCard key={event.id} event={event}/>)}</div> :
    <Link href="/resources">No upcoming events. View the full catalogue.</Link>;
}
