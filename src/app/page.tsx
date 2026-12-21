import Link from "next/link";
import { headers } from "next/headers";
import {
  Activity, ArrowDownRight, ArrowUpRight, Boxes, ChartNoAxesCombined,
  ClipboardList, CreditCard, Factory, Package, Route, ShoppingBag, Truck,
  Wallet, Users, CircleAlert, Plus, CalendarDays, ChevronRight,
} from "lucide-react";
import { auth } from "@/lib/auth";
import { db } from "@/lib/db";
import SignOutButton from "@/components/sign-out-button";

type DashboardStats = {
  today_sales: string;
  month_sales: string;
  outstanding: string;
  today_orders: string;
  product_count: string;
  customer_count: string;
  low_stock_count: string;
};

type RecentSale = {
  invoice_number: string;
  customer_name: string;
  total: string;
  status: string;
  sale_date: Date;
};

const money = (value: string | number) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency", currency: "LKR", maximumFractionDigits: 2,
  }).format(Number(value || 0));

const number = (value: string | number) =>
  new Intl.NumberFormat("en-LK", { maximumFractionDigits: 0 }).format(Number(value || 0));

const navigation = [
  { label: "Overview", href: "/", icon: ChartNoAxesCombined },
  { label: "Sales", href: "/sales", icon: ShoppingBag },
  { label: "Products", href: "/products", icon: Package },
  { label: "Purchases", href: "/purchases", icon: Truck },
  { label: "Inventory", href: "/inventory", icon: Boxes },
  { label: "Production", href: "/production", icon: Factory },
  { label: "Customers", href: "/customers", icon: Users },
  { label: "Suppliers", href: "/suppliers", icon: Truck },
  { label: "Expenses", href: "/expenses", icon: Wallet },
  { label: "Finance", href: "/finance", icon: Wallet },
  { label: "Routes", href: "/routes", icon: Route },
  { label: "Reports", href: "/reports", icon: Activity },
];

async function getDashboardData() {
  const stats = await db.query<DashboardStats>(`
    select
      coalesce(sum(total) filter (
        where (sale_date at time zone 'Asia/Colombo')::date = (now() at time zone 'Asia/Colombo')::date
          and status = 'completed'
      ), 0)::text as today_sales,
      coalesce(sum(total) filter (
        where date_trunc('month', sale_date at time zone 'Asia/Colombo') =
              date_trunc('month', now() at time zone 'Asia/Colombo')
          and status = 'completed'
      ), 0)::text as month_sales,
      coalesce(sum(greatest(total - amount_paid, 0)) filter (
        where status = 'completed'
      ), 0)::text as outstanding,
      count(*) filter (
        where sale_date::date = (now() at time zone 'Asia/Colombo')::date
          and status = 'completed'
      )::text as today_orders,
      (select count(*)::text from products where is_active = true) as product_count,
      (select count(*)::text from customers where is_active = true) as customer_count,
      (select count(*)::text from (
        select p.id
        from products p
        left join inventory_balances b on b.product_id = p.id
        where p.is_active = true
        group by p.id, p.reorder_level
        having coalesce(sum(b.quantity), 0) <= p.reorder_level and p.reorder_level > 0
      ) low_stock) as low_stock_count
    from sales
  `);

  const recent = await db.query<RecentSale>(`
    select s.invoice_number,
      coalesce(c.name, 'Walk-in customer') as customer_name,
      s.total::text,
      s.status,
      s.sale_date
    from sales s
    left join customers c on c.id = s.customer_id
    where s.status <> 'void'
    order by s.sale_date desc
    limit 6
  `);

  return { stats: stats.rows[0], recent: recent.rows };
}

function MetricCard({
  label, value, note, icon: Icon, href,
}: {
  label: string; value: string; note: string; icon: typeof Wallet; href: string;
}) {
  return (
    <Link href={href} className="group rounded-2xl border border-[var(--border)] bg-white p-4 transition hover:-translate-y-0.5 hover:shadow-md sm:p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-[var(--muted)]">{label}</span>
        <span className="grid size-9 place-items-center rounded-xl bg-[#edf5f1] text-[var(--brand)]"><Icon size={18} /></span>
      </div>
      <p className="mt-4 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{value}</p>
      <div className="mt-2 flex items-center justify-between text-xs text-[var(--muted)]">
        <span>{note}</span><ArrowUpRight size={15} className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </div>
    </Link>
  );
}

export default async function Home() {
  const session = await auth.api.getSession({ headers: await headers() });
  let data: Awaited<ReturnType<typeof getDashboardData>> | null = null;
  let databaseReady = true;

  try {
    data = await getDashboardData();
  } catch {
    databaseReady = false;
  }

  const displayName = session?.user.name?.trim().split(/\s+/)[0] || "there";
  const today = new Intl.DateTimeFormat("en-LK", {
    weekday: "long", day: "numeric", month: "long", year: "numeric",
    timeZone: "Asia/Colombo",
  }).format(new Date());

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-[var(--border)] bg-white lg:flex">
        <Link href="/" className="flex h-[76px] items-center gap-3 border-b border-[var(--border)] px-6">
          <span className="grid size-10 place-items-center rounded-xl bg-[var(--brand)] text-lg font-bold text-white">E</span>
          <span><span className="block font-semibold tracking-tight">Elisha Sweets</span><span className="text-xs text-[var(--muted)]">Management System</span></span>
        </Link>
        <div className="px-4 pt-6">
          <p className="px-3 pb-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted)]">Workspace</p>
          <nav className="space-y-1">
            {navigation.map(({ label, href, icon: Icon }, index) => (
              <Link key={label} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm transition ${index === 0 ? "bg-[#edf5f1] font-semibold text-[var(--brand)]" : "text-[#52615a] hover:bg-[#f5f8f6]"}`}>
                <Icon size={18} />{label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-auto border-t border-[var(--border)] p-4">
          <div className="rounded-xl bg-[#f5f8f6] p-3">
            <p className="text-xs font-semibold">Elisha Sweets</p>
            <p className="mt-1 text-[11px] text-[var(--muted)]">Sri Lanka · LKR</p>
          </div>
        </div>
      </aside>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-[var(--border)] bg-white/95 px-4 backdrop-blur sm:px-7">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-[var(--brand)] text-sm font-bold text-white lg:hidden">E</span>
            <div><p className="text-sm font-semibold">Business overview</p><p className="hidden text-xs text-[var(--muted)] sm:block">Your business at a glance</p></div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-[var(--muted)] sm:block">{today}</span>
            <div className="grid size-9 place-items-center rounded-full bg-[#edf5f1] text-sm font-semibold text-[var(--brand)]">{displayName.slice(0,1).toUpperCase()}</div><SignOutButton/>
          </div>
        </header>

        <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 sm:py-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div><p className="text-sm font-medium text-[var(--brand)]">ELISHA SWEETS · BUSINESS OVERVIEW</p><h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">Good day, {displayName}.</h1><p className="mt-1 text-sm text-[var(--muted)]">Here&apos;s what&apos;s happening in your business.</p></div>
            <div className="flex flex-wrap gap-2">
              <Link href="/sales" className="inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--brand-dark)]"><Plus size={16} />New sale</Link>
              <Link href="/production" className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-4 py-2.5 text-sm font-semibold hover:bg-[#f7faf8]"><Factory size={16} />Record production</Link>
            </div>
          </div>

          {!databaseReady && (
            <section className="mt-7 flex gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950">
              <CircleAlert className="mt-0.5 shrink-0" size={19} />
              <div><p className="text-sm font-semibold">Business database setup is not complete</p><p className="mt-1 text-sm leading-6">Apply <code>db/migrations/0002_operational_core.sql</code> in the Neon SQL Editor. Dashboard figures will appear after the operational schema is installed.</p></div>
            </section>
          )}

          <section className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <MetricCard label="Sales today" value={money(data?.stats.today_sales ?? 0)} note={`${number(data?.stats.today_orders ?? 0)} completed invoices today`} icon={ShoppingBag} href="/sales" />
            <MetricCard label="Sales this month" value={money(data?.stats.month_sales ?? 0)} note="Completed sales · current month" icon={ChartNoAxesCombined} href="/reports" />
            <MetricCard label="Outstanding credit" value={money(data?.stats.outstanding ?? 0)} note="Unpaid balance on completed sales" icon={CreditCard} href="/customers" />
            <MetricCard label="Low-stock products" value={number(data?.stats.low_stock_count ?? 0)} note="At or below reorder level" icon={Boxes} href="/inventory" />
          </section>

          <section className="mt-7 grid gap-4 xl:grid-cols-[1.5fr_1fr]">
            <div className="rounded-2xl border border-[var(--border)] bg-white">
              <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
                <div><h2 className="font-semibold">Recent sales</h2><p className="mt-0.5 text-xs text-[var(--muted)]">Latest completed business activity</p></div>
                <Link href="/sales" className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand)]">View sales <ChevronRight size={14} /></Link>
              </div>
              {data?.recent.length ? (
                <div className="divide-y divide-[var(--border)]">
                  {data.recent.map((sale) => (
                    <div key={sale.invoice_number} className="flex items-center justify-between gap-3 px-5 py-4">
                      <div className="min-w-0"><p className="truncate text-sm font-semibold">{sale.customer_name}</p><p className="mt-1 text-xs text-[var(--muted)]">{sale.invoice_number} · {new Intl.DateTimeFormat("en-LK", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Colombo" }).format(new Date(sale.sale_date))}</p></div>
                      <div className="shrink-0 text-right"><p className="text-sm font-semibold tabular-nums">{money(sale.total)}</p><p className="mt-1 text-[10px] capitalize text-[var(--muted)]">{sale.status}</p></div>
                    </div>
                  ))}
                </div>
              ) : <div className="px-5 py-12 text-center"><ClipboardList className="mx-auto text-[#a5b2ab]" size={25} /><p className="mt-3 text-sm font-medium">No sales recorded yet</p><p className="mt-1 text-xs text-[var(--muted)]">Your invoices will appear here after your first sale.</p><Link href="/sales" className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[var(--brand)]">Create first sale <ArrowUpRight size={15} /></Link></div>}
            </div>

            <div className="space-y-4">
              <div className="rounded-2xl border border-[var(--border)] bg-white p-5">
                <div className="flex items-center justify-between"><h2 className="font-semibold">Workspace summary</h2><CalendarDays size={18} className="text-[var(--muted)]" /></div>
                <div className="mt-5 space-y-4">
                  <div className="flex items-center justify-between"><span className="text-sm text-[var(--muted)]">Active products</span><span className="text-sm font-semibold tabular-nums">{number(data?.stats.product_count ?? 0)}</span></div>
                  <div className="h-px bg-[var(--border)]" />
                  <div className="flex items-center justify-between"><span className="text-sm text-[var(--muted)]">Active customers / stores</span><span className="text-sm font-semibold tabular-nums">{number(data?.stats.customer_count ?? 0)}</span></div>
                </div>
              </div>
              <div className="rounded-2xl border border-[#d8e9e2] bg-gradient-to-br from-[#edf8f3] to-white p-5">
                <div className="flex items-center gap-2 text-[var(--brand)]"><Activity size={18} /><p className="text-sm font-semibold">ESMS business control</p></div>
                <p className="mt-2 text-sm leading-6 text-[#53645c]">Keep sales, stock, production and payments connected. Every completed transaction will update the relevant business records.</p>
                <p className="mt-3 text-xs font-medium text-[var(--brand)]">Sri Lanka · LKR · Asia/Colombo</p>
              </div>
            </div>
          </section>

          <section className="mt-8">
            <div className="mb-4"><h2 className="font-semibold">Workspace modules</h2><p className="mt-1 text-xs text-[var(--muted)]">Core areas of Elisha Sweets operations</p></div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {navigation.slice(1).map(({ label, href, icon: Icon }) => (
                <Link key={label} href={href} className="group flex items-center gap-3 rounded-2xl border border-[var(--border)] bg-white p-4 transition hover:border-[#b7d7ca] hover:shadow-sm">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf5f1] text-[var(--brand)]"><Icon size={18} /></span>
                  <span className="min-w-0"><span className="block truncate text-sm font-semibold">{label}</span><span className="mt-0.5 block text-[11px] text-[var(--muted)]">Open workspace</span></span>
                  <ArrowDownRight size={15} className="ml-auto shrink-0 text-[#a3afa8] transition group-hover:translate-x-0.5 group-hover:translate-y-0.5" />
                </Link>
              ))}
            </div>
          </section>

          <footer className="mt-10 border-t border-[var(--border)] py-5 text-xs text-[var(--muted)]">ESMS · Elisha Sweets · Private business workspace</footer>
        </main>

        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--border)] bg-white/95 px-1 py-2 backdrop-blur lg:hidden">
          {navigation.filter(({label})=>["Overview","Sales","Products","Inventory"].includes(label)).map(({label,href,icon:Icon}) => <Link key={label} href={href} className={`flex flex-col items-center gap-1 py-1 text-[10px] ${label === "Overview" ? "font-semibold text-[var(--brand)]" : "text-[var(--muted)]"}`}><Icon size={18}/>{label}</Link>)}
          <Link href="/more" className="flex flex-col items-center gap-1 py-1 text-[10px] text-[var(--muted)]"><Plus size={18}/>More</Link>
        </nav>
      </div>
    </div>
  );
}
