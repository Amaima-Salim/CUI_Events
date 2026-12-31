import Link from "next/link";
export default function Forbidden() {
  return (
    <div className="card mx-auto max-w-md text-center">
      <p className="text-6xl font-black text-rose-500">403</p>
      <h1 className="mt-2 text-xl">Access denied</h1>
      <p className="my-3 text-sm text-slate-500">Your role cannot open this page.</p>
      <Link className="btn" href="/">Go home</Link>
    </div>
  );
}
