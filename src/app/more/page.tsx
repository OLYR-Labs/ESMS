import Link from "next/link";
import { Activity, ArrowUpRight, Boxes, ChartNoAxesCombined, Factory, Package, Route, ShoppingBag, Truck, Users, Wallet } from "lucide-react";

const links=[
  {name:"Sales",href:"/sales",detail:"Invoices and collections",icon:ShoppingBag},
  {name:"Products",href:"/products",detail:"Products, materials and costing",icon:Package},
  {name:"Purchases",href:"/purchases",detail:"Supplier purchases and receiving",icon:Truck},
  {name:"Inventory",href:"/inventory",detail:"Stock levels and adjustments",icon:Boxes},
  {name:"Production",href:"/production",detail:"Recipes and production batches",icon:Factory},
  {name:"Customers & stores",href:"/customers",detail:"Wholesale and retail accounts",icon:Users},
  {name:"Suppliers",href:"/suppliers",detail:"Supplier directory",icon:Truck},
  {name:"Expenses",href:"/expenses",detail:"Record every business expense and where money goes",icon:Wallet},
  {name:"Finance",href:"/finance",detail:"Customer receipts, supplier settlements and refunds",icon:Wallet},
  {name:"Delivery routes",href:"/routes",detail:"Shop visits and delivery stops",icon:Route},
  {name:"Reports",href:"/reports",detail:"Sales, costs and profitability",icon:ChartNoAxesCombined},
];
export default function MorePage(){
  return <main className="mx-auto min-h-screen max-w-4xl px-4 py-8 pb-24 sm:px-7">
    <Link href="/" className="text-sm font-medium text-[var(--brand)]">← Back to overview</Link>
    <p className="mt-8 text-xs font-semibold uppercase tracking-[.14em] text-[var(--brand)]">Workspace navigation</p>
    <h1 className="mt-2 text-3xl font-semibold tracking-tight">All business modules</h1>
    <p className="mt-2 text-sm text-[var(--muted)]">Open any area of the Elisha Sweets workspace.</p>
    <div className="mt-7 grid grid-cols-1 gap-3 sm:grid-cols-2">
      {links.map(({name,href,detail,icon:Icon})=><Link key={href} href={href} className="group flex items-center gap-4 rounded-2xl border border-[var(--border)] bg-white p-4 transition hover:-translate-y-0.5 hover:border-[#c6d9f4] hover:shadow-sm">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[#edf4ff] text-[var(--brand)]"><Icon size={20}/></span>
        <span className="min-w-0 flex-1"><b className="block text-sm">{name}</b><small className="mt-1 block text-xs text-[var(--muted)]">{detail}</small></span>
        <ArrowUpRight size={17} className="text-[var(--muted)] transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"/>
      </Link>)}
    </div>
    <footer className="mt-10 border-t border-[var(--border)] pt-5 text-xs text-[var(--muted)]">ESMS · Elisha Sweets · LKR · Asia/Colombo</footer>
  </main>;
}
