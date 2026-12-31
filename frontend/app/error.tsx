"use client";
export default function Error({ reset }: { reset: () => void }) {
  return (
    <div role="alert" className="card mx-auto max-w-md text-center">
      <h1 className="text-xl">Something went wrong</h1>
      <p className="my-3 text-sm text-slate-500">The booking service may be unavailable. Please try again.</p>
      <button className="btn" onClick={reset}>Try again</button>
    </div>
  );
}
