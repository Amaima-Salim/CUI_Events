import Link from "next/link";
export default function NotFound() {
  return (
    <div className="card mx-auto max-w-md text-center">
      <p className="text-6xl font-black text-indigo-600">404</p>
      <h1 className="mt-2 text-xl">Event not found</h1>
      <p className="my-3 text-sm text-slate-500">It may have been removed, or the link is wrong.</p>
      <Link className="btn" href="/resources">Back to events</Link>
    </div>
  );
}
