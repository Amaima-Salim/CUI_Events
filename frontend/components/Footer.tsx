import { student } from "@/lib/student";
export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-5 text-sm text-slate-500">
        <span>CUI Campus Event Reservation Service | CSC337</span>
        <span className="font-medium text-slate-700">{student.name} | {student.regNo}</span>
      </div>
    </footer>
  );
}
