"use client";
import { Bookmark } from "lucide-react";
import { useSyncExternalStore } from "react";
import { useToast } from "./Toast";

const key = "cui.saved.v1";
function read() {
  try { return localStorage.getItem(key) || "[]"; } catch { return "[]"; }
}
function ids(raw: string): string[] {
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(id => typeof id==="string" && /^[a-f0-9]{24}$/i.test(id)) : [];
  } catch { return []; }
}
function listen(fn:()=>void) {
  window.addEventListener("storage",fn);
  window.addEventListener("saved-change",fn);
  return () => {
    window.removeEventListener("storage",fn);
    window.removeEventListener("saved-change",fn);
  };
}
export function useSaved() {
  return ids(useSyncExternalStore(listen,read,()=>"[]"));
}
export default function Save({id,title}:{id:string;title:string}) {
  const saved=useSaved().includes(id);
  const toast=useToast();
  return <button type="button" className="save" aria-pressed={saved}
    aria-label={(saved?"Unsave ":"Save ")+title} title={saved?"Remove from saved":"Save on this device"}
    onClick={()=>{
      const current=ids(read());
      try {
        localStorage.setItem(key,JSON.stringify(saved?current.filter(x=>x!==id):[...new Set([id,...current])]));
        window.dispatchEvent(new Event("saved-change"));
        toast(saved?"Removed from saved events":"Saved on this device");
      } catch { toast("Browser storage unavailable","error"); }
    }}><Bookmark size={19} fill={saved?"currentColor":"none"}/></button>
}
