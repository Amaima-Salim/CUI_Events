import Link from "next/link";
import type { Metadata } from "next";
import ResourceCard from "@/components/ResourceCard";
import { Empty } from "@/components/ui";
import { getEvents } from "@/lib/api";
import { CATEGORIES } from "@/lib/types";

export const dynamic = "force-dynamic"; // SSR, never cached by Next.js
export const metadata: Metadata = { title: "Events" };
const sorts = { startsAt: "Soonest first", "-seatsLeft": "Most seats", title: "Title A to Z" };

export default async function Events({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const q = String(params.q ?? "").slice(0, 80);
  const category = CATEGORIES.find((c) => c === params.category) ?? "";
  const sort = params.sort && params.sort in sorts ? params.sort : "startsAt";
  const page = Math.max(1, Math.floor(Number(params.page)) || 1);
  const { data, meta } = await getEvents({ page: String(page), limit: "6", q, sort, ...(category && { category }) }, { cache: "no-store" });
  const href = (change: Record<string, string>) => `/resources?${new URLSearchParams({ q, category, sort, page: "1", ...change })}`;

  return (
    <>
      <h1>Campus events</h1>
      <p className="mt-1 text-slate-500">{meta.total} event{meta.total === 1 ? "" : "s"} found</p>
      <form action="/resources" className="mt-5 flex flex-wrap gap-2">
        <input className="input mt-0 min-w-48 flex-1" name="q" defaultValue={q} placeholder="Search by title, venue or topic" aria-label="Search" />
        <input type="hidden" name="category" value={category} />
        <select className="input mt-0 w-auto" name="sort" defaultValue={sort} aria-label="Sort">
          {Object.entries(sorts).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
        <button className="btn">Search</button>
      </form>
      <div className="my-4 flex flex-wrap gap-2">
        {["", ...CATEGORIES].map((c) => (
          <Link key={c || "all"} href={href({ category: c })}
            className={`rounded-md border px-3 py-1.5 text-sm ${c === category ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-300 bg-white hover:border-indigo-400"}`}>
            {c || "All"}
          </Link>
        ))}
      </div>
      {data.length === 0 ? <Empty>No events match your search. <Link className="text-indigo-700 underline" href="/resources">Clear filters</Link></Empty> : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{data.map((e) => <ResourceCard key={e.id} event={e} />)}</div>
      )}
      {meta.totalPages > 1 && (
        <nav aria-label="Pagination" className="mt-6 flex items-center justify-center gap-4 text-sm">
          {page > 1 && <Link className="btn btn-secondary" href={href({ page: String(page - 1) })}>Previous</Link>}
          <span>Page {meta.page} of {meta.totalPages}</span>
          {page < meta.totalPages && <Link className="btn btn-secondary" href={href({ page: String(page + 1) })}>Next</Link>}
        </nav>
      )}
    </>
  );
}
