import Link from "next/link";
import { ArrowUpRight, Boxes, ChartNoAxesCombined, ClipboardList, Package, Route, Wallet } from "lucide-react";

const modules = [
  { title: "Sales", detail: "Invoices, payments and daily sales", icon: ClipboardList },
  { title: "Products", detail: "Products, prices and costing", icon: Package },
  { title: "Inventory", detail: "Raw materials and finished goods", icon: Boxes },
  { title: "Routes", detail: "Shops, visits and route performance", icon: Route },
  { title: "Finance", detail: "Expenses, credit and daily closing", icon: Wallet },
  { title: "Analytics", detail: "Business performance and reports", icon: ChartNoAxesCombined },
];

export default function Home() {
  return (
    <main className="min-h-screen">
      <header className="flex h-16 items-center justify-between border-b border-[var(--border)] bg-white px-5 md:px-9">
        <Link href="/" className="flex items-center gap-3 font-semibold tracking-tight">
          <span className="grid size-9 place-items-center rounded-xl bg-[var(--brand)] text-sm font-bold text-white">E</span>
          <span>Elisha Sweets <span className="font-normal text-[var(--muted)]">/ ESMS</span></span>
        </Link>
        <span className="rounded-full border border-[var(--border)] px-3 py-1 text-xs text-[var(--muted)]">Foundation preview</span>
      </header>
      <div className="mx-auto max-w-7xl px-5 py-10 md:px-9">
        <p className="text-sm font-medium text-[var(--brand)]">BUSINESS OVERVIEW</p>
        <div className="mt-2 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Good day.</h1>
            <p className="mt-2 text-sm text-[var(--muted)]">Your Elisha Sweets workspace starts here.</p>
          </div>
          <p className="text-sm text-[var(--muted)]">Sri Lanka · LKR · Asia/Colombo</p>
        </div>
        <section className="mt-9 rounded-2xl border border-[#d8e9e2] bg-gradient-to-br from-[#edf8f3] to-white p-6 md:p-8">
          <div className="max-w-2xl">
            <span className="text-xs font-semibold tracking-wide text-[var(--brand)]">FOUNDATION SETUP</span>
            <h2 className="mt-2 text-xl font-semibold">A clearer view of the whole business.</h2>
            <p className="mt-2 text-sm leading-6 text-[var(--muted)]">The dashboard will display verified business figures once authentication and database-backed modules are connected. No sample financial figures are presented as real results.</p>
          </div>
        </section>
        <div className="mt-9 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Workspace modules</h2>
          <span className="text-xs text-[var(--muted)]">Foundation navigation</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {modules.map(({ title, detail, icon: Icon }) => (
            <div key={title} className="rounded-2xl border border-[var(--border)] bg-white p-5">
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-[#edf5f1] text-[var(--brand)]"><Icon size={19} /></span>
                <ArrowUpRight size={17} className="text-[#9aa69f]" />
              </div>
              <h3 className="mt-5 font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">{detail}</p>
            </div>
          ))}
        </div>
        <footer className="mt-12 border-t border-[var(--border)] py-5 text-xs text-[var(--muted)]">ESMS · Elisha Sweets · Phase 1 foundation</footer>
      </div>
    </main>
  );
}
