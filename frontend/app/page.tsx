import Link from "next/link";
import { ArrowUpRight, ArrowRight } from "lucide-react";
import Upcoming from "@/components/Upcoming";
export const dynamic = "force-static";
export default function Home(){
  return <>
    <section className="mast">
      <div>
        <p className="kicker">COMSATS University Islamabad</p>
        <h1>On campus<span>.</span></h1>
        <p className="max-w-md text-lg text-slate-600">Find a workshop, catch a talk or join a competition. Reserve your seat and keep your tickets in one place.</p>
      </div>
      <div className="quick">
        <Link href="/resources">Browse events <ArrowUpRight/></Link>
        <Link href="/saved">Saved events <ArrowUpRight/></Link>
        <Link href="/dashboard">My reservations <ArrowUpRight/></Link>
      </div>
    </section>
    <div className="my-6 flex items-center justify-between">
      <h2 className="text-2xl">Coming up</h2>
      <Link href="/resources" className="flex items-center gap-2 text-sm font-semibold hover:underline">All events <ArrowRight size={17}/></Link>
    </div>
    <Upcoming/>
  </>;
}
