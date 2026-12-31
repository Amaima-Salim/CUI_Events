"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useSaved } from "@/components/Bookmark";
import ResourceCard from "@/components/ResourceCard";
import Save from "@/components/Bookmark";
import { request } from "@/lib/client";
import type { EventItem } from "@/lib/types";

function Entry({id}:{id:string}) {
  const item=useQuery({queryKey:["events","saved",id],queryFn:()=>request<EventItem>("events/"+id)});
  if(item.isPending) return <p role="status">Loading event…</p>;
  if(item.isError) return <div className="card">Event unavailable. <button className="underline" onClick={()=>item.refetch()}>Retry</button><Save id={id} title="unavailable event"/></div>;
  return <ResourceCard event={item.data}/>;
}
export default function Saved(){
  const saved=useSaved();
  return <>
    <h1>Saved events</h1>
    <p className="mt-2 mb-6 text-slate-600">Saved in this browser only. Saving an event does not reserve a seat.</p>
    {saved.length ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{saved.map(id=><Entry key={id} id={id}/>)}</div> :
      <div className="card"><p>Use the bookmark beside an event to keep it here.</p><Link className="btn mt-4" href="/resources">Browse events</Link></div>}
  </>;
}
