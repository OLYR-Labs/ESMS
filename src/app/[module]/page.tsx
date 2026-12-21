import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Activity, ArrowLeft, Boxes, ChartNoAxesCombined, ClipboardList,
  Factory, Package, Plus, Route, ShoppingBag, Truck, Users, Wallet,
} from "lucide-react";
import { db } from "@/lib/db";
import SignOutButton from "@/components/sign-out-button";
import {
  adjustStock, assignRouteStop, createCustomer, createExpense, createProduct,
  createProductionBatch, createRecipe, createRoute, createSale, createSupplier,
  recordPayment, receivePurchase, returnSale,
} from "@/app/actions";

type Row = Record<string, string | number | Date | null>;

const nav = [
  ["Overview","/",ChartNoAxesCombined],["Sales","/sales",ShoppingBag],
  ["Products","/products",Package],["Purchases","/purchases",Truck],["Inventory","/inventory",Boxes],
  ["Production","/production",Factory],["Customers","/customers",Users],
  ["Suppliers","/suppliers",Truck],["Expenses","/expenses",Wallet],["Finance","/finance",Wallet],
  ["Routes","/routes",Route],["Reports","/reports",Activity],
] as const;

const definitions: Record<string,{title:string;description:string;icon:typeof Wallet;query:string}> = {
  sales:{title:"Sales & invoices",description:"Create invoices, receive payments and follow outstanding balances.",icon:ShoppingBag,query:`
    select s.id::text,s.invoice_number,coalesce(c.name,'Walk-in customer') customer,
    s.sale_type,s.status,s.total::text,s.amount_paid::text,
    case when s.status='completed' then greatest(s.total-s.amount_paid,0) else 0 end::text outstanding,s.sale_date
    from sales s left join customers c on c.id=s.customer_id order by s.sale_date desc limit 100`},
  products:{title:"Products & costing",description:"Manage finished goods, raw materials, packaging, prices and unit costs.",icon:Package,query:`
    select p.id::text,p.sku,p.name,p.product_type,p.unit,p.sale_price::text,p.cost_price::text,
    coalesce(sum(b.quantity),0)::text stock,p.reorder_level::text,p.is_active
    from products p left join inventory_balances b on b.product_id=p.id
    group by p.id order by p.created_at desc limit 100`},
  purchases:{title:"Purchases & suppliers",description:"Receive raw materials and finished goods, update stock and record supplier settlements.",icon:Truck,query:`
    select p.purchase_number,coalesce(s.name,'Unassigned supplier') supplier,p.status,p.total::text,p.amount_paid::text,
    greatest(p.total-p.amount_paid,0)::text outstanding,p.purchase_date
    from purchases p left join suppliers s on s.id=p.supplier_id order by p.purchase_date desc limit 100`},
  inventory:{title:"Inventory control",description:"View on-hand quantities and record audited stock adjustments.",icon:Boxes,query:`
    select p.id::text,p.name,p.product_type,p.unit,coalesce(sum(b.quantity),0)::text quantity,
    p.reorder_level::text reorder_level,
    case when coalesce(sum(b.quantity),0)<=p.reorder_level and p.reorder_level>0 then 'Reorder' else 'In stock' end stock_status
    from products p left join inventory_balances b on b.product_id=p.id
    where p.is_active=true group by p.id order by p.name limit 200`},
  production:{title:"Production",description:"Set product recipes and record completed batches against available ingredients.",icon:Factory,query:`
    select b.id::text,b.batch_number,p.name product,b.planned_quantity::text planned,
    b.produced_quantity::text produced,b.status,b.production_date
    from production_batches b join products p on p.id=b.product_id order by b.created_at desc limit 100`},
  customers:{title:"Customers & stores",description:"Manage wholesale stores, retail customers and outstanding credit.",icon:Users,query:`
    select c.id::text,c.name,c.customer_type,c.phone,c.credit_limit::text,
    (c.opening_balance+coalesce(sum(s.total-s.amount_paid) filter(where s.status='completed'),0))::text outstanding,
    c.is_active from customers c left join sales s on s.customer_id=c.id
    group by c.id order by c.name limit 150`},
  suppliers:{title:"Suppliers",description:"Keep supplier contacts and purchasing relationships in one place.",icon:Truck,query:`
    select id::text,name,contact_person,phone,email,address,is_active from suppliers order by name limit 150`},
  expenses:{title:"Expenses register",description:"Record every business expense and track exactly where the money goes.",icon:Wallet,query:`
    select expense_number reference,expense_date date,category,description,paid_to,amount::text,payment_method,reference_number,notes
    from expenses order by expense_date desc,created_at desc limit 250`},
  finance:{title:"Finance & payments",description:"Review customer receipts, supplier settlements, expenses and refunds.",icon:Wallet,query:`
    select expense_number reference,category,description,amount::text,expense_date date,payment_method method,'Expense' record_type
    from expenses
    union all
    select p.payment_number,'Customer payment',coalesce(s.invoice_number,'On-account payment'),p.amount::text,p.payment_date::date,p.method,'Receipt'
    from payments p left join sales s on s.id=p.sale_id
    union all
    select sp.payment_number,'Supplier payment',coalesce(pu.purchase_number,'On-account payment'),sp.amount::text,sp.payment_date::date,sp.method,'Supplier payment'
    from supplier_payments sp left join purchases pu on pu.id=sp.purchase_id
    union all
    select r.refund_number,'Customer refund',s.invoice_number,(-r.amount)::text,r.created_at::date,r.method,'Refund'
    from refunds r join sales s on s.id=r.sale_id
    order by date desc limit 150`},
  routes:{title:"Delivery routes",description:"Organise shop visits and delivery stops by route.",icon:Route,query:`
    select r.id::text,r.name,r.description,count(rs.id)::text stops,r.is_active
    from delivery_routes r left join route_stops rs on rs.route_id=r.id
    group by r.id order by r.name limit 100`},
  reports:{title:"Business reports",description:"Review actual sales, expenses, collections and estimated gross profit.",icon:ChartNoAxesCombined,query:`
    select to_char(month,'YYYY-MM') month,sales::text,collections::text,expenses::text,
    (sales-expenses-cost_of_goods)::text estimated_gross_profit
    from (
      select date_trunc('month',d)::date month,
      coalesce(sum(total) filter(where kind='sale'),0) sales,
      coalesce(sum(total) filter(where kind='receipt'),0) collections,
      coalesce(sum(total) filter(where kind='expense'),0) expenses,
      coalesce(sum(total) filter(where kind='cost'),0) cost_of_goods
      from (
        select sale_date d,total,'sale' kind from sales where status='completed'
        union all select payment_date,amount,'receipt' from payments
        union all select expense_date::timestamptz,amount,'expense' from expenses
        union all select s.sale_date,(si.quantity*si.unit_cost),'cost'
          from sale_items si join sales s on s.id=si.sale_id where s.status='completed'
      ) t group by 1
    ) monthly order by month desc limit 12`},
};

function display(v: unknown) {
  if (v === null || v === undefined) return "—";
  if (v instanceof Date) return new Intl.DateTimeFormat("en-LK",{dateStyle:"medium",timeZone:"Asia/Colombo"}).format(v);
  if (typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v)) return new Intl.DateTimeFormat("en-LK",{dateStyle:"medium",timeZone:"Asia/Colombo"}).format(new Date(v));
  return String(v);
}
function lkr(v: unknown) {
  return new Intl.NumberFormat("en-LK",{style:"currency",currency:"LKR",maximumFractionDigits:2}).format(Number(v||0));
}
function Field({label,name,type="text",required=false,step}:{label:string;name:string;type?:string;required?:boolean;step?:string}) {
  return <label className="block min-w-0"><span className="mb-1.5 block text-xs font-medium text-[#58665f]">{label}</span><input name={name} type={type} step={step} required={required} className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[#dcefe7]" /></label>;
}
function SelectField({label,name,options,required=false}:{label:string;name:string;options:{id:string;name:string}[];required?:boolean}) {
  return <label className="block min-w-0"><span className="mb-1.5 block text-xs font-medium text-[#58665f]">{label}</span><select name={name} required={required} defaultValue="" className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm outline-none focus:border-[var(--brand)]"><option value="" disabled>Select {label.toLowerCase()}</option>{options.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select></label>;
}
function Submit({children="Save record"}:{children?:string}) { return <button className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[var(--brand-dark)]"><Plus size={15}/>{children}</button>; }

export default async function ModulePage({params}:{params:Promise<{module:string}>}) {
  const {module}=await params;
  const definition=definitions[module];
  if(!definition) notFound();
  const [result,productsResult,customersResult,routesResult,expenseSummary]=await Promise.all([
    db.query<Row>(definition.query),
    db.query<{id:string;name:string;sale_price:string;product_type:string}>("select id,name,sale_price::text,product_type from products where is_active=true order by name"),
    db.query<{id:string;name:string}>("select id,name from customers where is_active=true order by name"),
    db.query<{id:string;name:string}>("select id,name from delivery_routes where is_active=true order by name"),
    db.query<{month_total:string;all_time_total:string;month_count:string}>(`select
      coalesce(sum(amount) filter(where date_trunc('month',expense_date)=date_trunc('month',current_date)),0)::text month_total,
      coalesce(sum(amount),0)::text all_time_total,
      count(*) filter(where date_trunc('month',expense_date)=date_trunc('month',current_date))::text month_count
      from expenses`),
  ]);
  const rows=result.rows;
  const products=productsResult.rows;
  const customers=customersResult.rows;
  const routes=routesResult.rows;
  const Icon=definition.icon;
  return <div className="min-h-screen pb-24 lg:pb-8">
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-[var(--border)] bg-white lg:flex">
      <Link href="/" className="flex h-[76px] items-center gap-3 border-b border-[var(--border)] px-6"><span className="grid size-10 place-items-center rounded-xl bg-[var(--brand)] text-lg font-bold text-white">E</span><span><b className="block text-sm">Elisha Sweets</b><small className="text-xs text-[var(--muted)]">Management System</small></span></Link>
      <nav className="space-y-1 px-4 py-6">{nav.map(([label,href,NavIcon])=><Link key={href} href={href} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${(href==="/"&&module==="")||href===`/${module}`?"bg-[#edf5f1] font-semibold text-[var(--brand)]":"text-[#58665f] hover:bg-[#f5f8f6]"}`}><NavIcon size={18}/>{label}</Link>)}</nav>
      <div className="mt-auto border-t border-[var(--border)] p-4 text-xs text-[var(--muted)]">Sri Lanka · LKR · Asia/Colombo</div>
    </aside>
    <div className="lg:pl-64">
      <header className="sticky top-0 z-10 flex h-[68px] items-center justify-between border-b border-[var(--border)] bg-white/95 px-4 backdrop-blur sm:px-7"><Link href="/" className="inline-flex items-center gap-2 text-sm text-[var(--muted)] lg:hidden"><ArrowLeft size={17}/> ESMS</Link><p className="hidden text-sm font-semibold lg:block">Elisha Sweets / {definition.title}</p><div className="flex items-center gap-3"><span className="hidden text-xs text-[var(--muted)] sm:block">Private workspace</span><SignOutButton/></div></header>
      <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-7 sm:py-8">
        <div className="flex items-start gap-3"><span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-[#eaf4ef] text-[var(--brand)]"><Icon size={21}/></span><div><p className="text-xs font-semibold uppercase tracking-[.13em] text-[var(--brand)]">Elisha Sweets · Workspace</p><h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">{definition.title}</h1><p className="mt-1 text-sm text-[var(--muted)]">{definition.description}</p></div></div>

        {module==="sales"&&<section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Create a sale</h2><p className="mt-1 text-xs text-[var(--muted)]">Add up to five products per invoice. Stock, customer credit and payment are saved together in one transaction.</p><form action={createSale} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Product 1 (optional)" name="product_1" options={products.filter(p=>p.product_type==="finished").map(p=>({id:p.id,name:p.name}))} required/><Field label="Quantity 1" name="quantity_1" type="number" step="0.001"/><Field label="Unit price 1 (LKR)" name="unit_price_1" type="number" step="0.01"/><SelectField label="Product 2 (optional)" name="product_2" options={products.filter(p=>p.product_type==="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 2" name="quantity_2" type="number" step="0.001"/><Field label="Unit price 2 (LKR)" name="unit_price_2" type="number" step="0.01"/><SelectField label="Product 3 (optional)" name="product_3" options={products.filter(p=>p.product_type==="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 3" name="quantity_3" type="number" step="0.001"/><Field label="Unit price 3 (LKR)" name="unit_price_3" type="number" step="0.01"/><SelectField label="Product 4 (optional)" name="product_4" options={products.filter(p=>p.product_type==="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 4" name="quantity_4" type="number" step="0.001"/><Field label="Unit price 4 (LKR)" name="unit_price_4" type="number" step="0.01"/><SelectField label="Product 5 (optional)" name="product_5" options={products.filter(p=>p.product_type==="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 5" name="quantity_5" type="number" step="0.001"/><Field label="Unit price 5 (LKR)" name="unit_price_5" type="number" step="0.01"/><SelectField label="Customer (optional)" name="customer_id" options={customers}/><Field label="Discount (LKR)" name="discount" type="number" step="0.01"/><Field label="Amount paid (LKR)" name="amount_paid" type="number" step="0.01"/><label className="block"><span className="mb-1.5 block text-xs font-medium text-[#58665f]">Sale type</span><select name="sale_type" className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm"><option value="retail">Retail</option><option value="wholesale">Wholesale</option></select></label><label className="block"><span className="mb-1.5 block text-xs font-medium text-[#58665f]">Payment method</span><select name="payment_method" className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option></select></label><div className="sm:col-span-2 xl:col-span-4"><Submit>Create invoice</Submit></div></form></section>}

        {module==="sales"&&<section className="mt-4 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Return a complete invoice</h2><p className="mt-1 text-xs text-[var(--muted)]">This reverses the full invoice, restores the sold stock and records a refund for any amount already collected. Manager access required.</p><form action={returnSale} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Completed invoice" name="sale_id" options={rows.filter(r=>r.status==="completed"&&r.id).map(r=>({id:String(r.id),name:`${r.invoice_number} · ${r.customer} · ${lkr(r.total)}`}))} required/><Field label="Return reason" name="reason" required/><label><span className="mb-1.5 block text-xs font-medium">Refund method</span><select name="refund_method" className="w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="other">Other</option></select></label><div className="sm:col-span-2 xl:col-span-4"><Submit>Process return</Submit></div></form></section>}
        {module==="products"&&<section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Add a product or material</h2><form action={createProduct} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Field label="Product name" name="name" required/><Field label="SKU (optional)" name="sku"/><label><span className="mb-1.5 block text-xs font-medium">Type</span><select name="product_type" className="w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm"><option value="finished">Finished product</option><option value="raw_material">Raw material</option><option value="packaging">Packaging</option></select></label><Field label="Unit (piece, kg, pack)" name="unit"/><Field label="Selling price (LKR)" name="sale_price" type="number" step="0.01"/><Field label="Unit cost (LKR)" name="cost_price" type="number" step="0.01"/><Field label="Reorder level" name="reorder_level" type="number" step="0.001"/><div className="sm:col-span-2 xl:col-span-4"><Submit>Add product</Submit></div></form></section>}

        {module==="customers"&&<section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Add customer or store</h2><form action={createCustomer} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Field label="Name" name="name" required/><label><span className="mb-1.5 block text-xs font-medium">Customer type</span><select name="customer_type" className="w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm"><option value="wholesale">Wholesale store</option><option value="retail">Retail customer</option></select></label><Field label="Phone" name="phone"/><Field label="Address" name="address"/><Field label="Credit limit (LKR)" name="credit_limit" type="number" step="0.01"/><Field label="Opening balance (LKR)" name="opening_balance" type="number" step="0.01"/><Field label="Notes" name="notes"/><div className="sm:col-span-2 xl:col-span-4"><Submit>Add customer</Submit></div></form></section>}

        {module==="suppliers"&&<section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Add supplier</h2><form action={createSupplier} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><Field label="Supplier name" name="name" required/><Field label="Contact person" name="contact_person"/><Field label="Phone" name="phone"/><Field label="Email" name="email" type="email"/><Field label="Address" name="address"/><Field label="Notes" name="notes"/><div className="sm:col-span-2 xl:col-span-4"><Submit>Add supplier</Submit></div></form></section>}

        {module==="purchases"&&<section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Receive a purchase</h2><p className="mt-1 text-xs text-[var(--muted)]">Add up to five purchase lines. Receiving updates warehouse stock and records any supplier settlement atomically.</p><form action={receivePurchase} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Supplier (optional)" name="supplier_id" options={await db.query<{id:string;name:string}>("select id,name from suppliers where is_active=true order by name").then(r=>r.rows)}/><SelectField label="Product / material 1" name="product_1" options={products.map(p=>({id:p.id,name:p.name}))} required/><Field label="Quantity 1" name="quantity_1" type="number" step="0.001"/><Field label="Unit cost 1 (LKR)" name="unit_cost_1" type="number" step="0.01"/><SelectField label="Product / material 2" name="product_2" options={products.map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 2" name="quantity_2" type="number" step="0.001"/><Field label="Unit cost 2 (LKR)" name="unit_cost_2" type="number" step="0.01"/><SelectField label="Product / material 3" name="product_3" options={products.map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 3" name="quantity_3" type="number" step="0.001"/><Field label="Unit cost 3 (LKR)" name="unit_cost_3" type="number" step="0.01"/><SelectField label="Product / material 4" name="product_4" options={products.map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 4" name="quantity_4" type="number" step="0.001"/><Field label="Unit cost 4 (LKR)" name="unit_cost_4" type="number" step="0.01"/><SelectField label="Product / material 5" name="product_5" options={products.map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 5" name="quantity_5" type="number" step="0.001"/><Field label="Unit cost 5 (LKR)" name="unit_cost_5" type="number" step="0.01"/><Field label="Amount paid (LKR)" name="amount_paid" type="number" step="0.01"/><label><span className="mb-1.5 block text-xs font-medium">Payment method</span><select name="payment_method" className="w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="cheque">Cheque</option><option value="other">Other</option></select></label><div className="sm:col-span-2 xl:col-span-4"><Submit>Receive purchase</Submit></div></form></section>}
        {module==="inventory"&&<section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Adjust warehouse stock</h2><p className="mt-1 text-xs text-[var(--muted)]">Every adjustment records who changed stock and why.</p><form action={adjustStock} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Product" name="product_id" options={products.map(p=>({id:p.id,name:p.name}))} required/><Field label="Quantity" name="quantity" type="number" step="0.001" required/><label><span className="mb-1.5 block text-xs font-medium">Direction</span><select name="direction" className="w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm"><option value="in">Stock in</option><option value="out">Stock out</option></select></label><Field label="Reason / reference" name="notes" required/><div className="sm:col-span-2 xl:col-span-4"><Submit>Save adjustment</Submit></div></form></section>}

        {module==="production"&&<><section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Product recipe</h2><p className="mt-1 text-xs text-[var(--muted)]">Define the ingredient quantities required to produce one batch. Up to eight ingredients can be recorded.</p><form action={createRecipe} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Finished product" name="product_id" options={products.filter(p=>p.product_type==="finished").map(p=>({id:p.id,name:p.name}))} required/><Field label="Batch output (units)" name="batch_output" type="number" step="0.001" required/><SelectField label="Ingredient 1 (optional)" name="ingredient_1" options={products.filter(p=>p.product_type!=="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 1" name="quantity_1" type="number" step="0.001"/><SelectField label="Ingredient 2 (optional)" name="ingredient_2" options={products.filter(p=>p.product_type!=="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 2" name="quantity_2" type="number" step="0.001"/><SelectField label="Ingredient 3 (optional)" name="ingredient_3" options={products.filter(p=>p.product_type!=="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 3" name="quantity_3" type="number" step="0.001"/><SelectField label="Ingredient 4 (optional)" name="ingredient_4" options={products.filter(p=>p.product_type!=="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 4" name="quantity_4" type="number" step="0.001"/><SelectField label="Ingredient 5 (optional)" name="ingredient_5" options={products.filter(p=>p.product_type!=="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 5" name="quantity_5" type="number" step="0.001"/><SelectField label="Ingredient 6 (optional)" name="ingredient_6" options={products.filter(p=>p.product_type!=="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 6" name="quantity_6" type="number" step="0.001"/><SelectField label="Ingredient 7 (optional)" name="ingredient_7" options={products.filter(p=>p.product_type!=="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 7" name="quantity_7" type="number" step="0.001"/><SelectField label="Ingredient 8 (optional)" name="ingredient_8" options={products.filter(p=>p.product_type!=="finished").map(p=>({id:p.id,name:p.name}))}/><Field label="Quantity 8" name="quantity_8" type="number" step="0.001"/><Field label="Instructions" name="instructions"/><div className="sm:col-span-2 xl:col-span-4"><Submit>Save recipe</Submit></div></form></section><section className="mt-4 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Complete production batch</h2><form action={createProductionBatch} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Finished product" name="product_id" options={products.filter(p=>p.product_type==="finished").map(p=>({id:p.id,name:p.name}))} required/><Field label="Quantity produced" name="quantity" type="number" step="0.001" required/><div className="sm:col-span-2 xl:col-span-4"><Submit>Record production</Submit></div></form></section></>}

        {module==="expenses"&&<div className="mt-7 grid gap-3 sm:grid-cols-3"><div className="rounded-2xl border border-[var(--border)] bg-white p-4"><p className="text-xs text-[var(--muted)]">Expenses this month</p><p className="mt-2 text-xl font-semibold">{lkr(expenseSummary.rows[0].month_total)}</p></div><div className="rounded-2xl border border-[var(--border)] bg-white p-4"><p className="text-xs text-[var(--muted)]">Records this month</p><p className="mt-2 text-xl font-semibold">{expenseSummary.rows[0].month_count}</p></div><div className="rounded-2xl border border-[var(--border)] bg-white p-4"><p className="text-xs text-[var(--muted)]">All recorded expenses</p><p className="mt-2 text-xl font-semibold">{lkr(expenseSummary.rows[0].all_time_total)}</p></div></div>}

        {module==="expenses"&&<><section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold">Record a business expense</h2><p className="mt-1 text-xs text-[var(--muted)]">Record every payment made using business money. Include who received it and a receipt or reference where available.</p></div><span className="rounded-full bg-[#edf5f1] px-3 py-1 text-xs font-semibold text-[var(--brand)]">LKR</span></div><form action={createExpense} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><label className="block min-w-0"><span className="mb-1.5 block text-xs font-medium">Expense category</span><select name="category" required className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm"><option value="">Choose category</option>{["Raw materials","Packaging","Wages & salaries","Transport & fuel","Vehicle maintenance","Utilities (electricity/water)","Rent","Repairs & maintenance","Equipment","Telephone & internet","Marketing & advertising","Office supplies","Bank charges","Taxes & licences","Meals & refreshments","Other"].map(v=><option key={v} value={v}>{v}</option>)}</select></label><Field label="What was the money used for?" name="description" required/><Field label="Amount (LKR)" name="amount" type="number" step="0.01" required/><Field label="Date paid" name="expense_date" type="date" required/><Field label="Paid to / vendor" name="paid_to" required/><label className="block min-w-0"><span className="mb-1.5 block text-xs font-medium">Payment method</span><select name="payment_method" className="w-full rounded-xl border border-[var(--border)] bg-white px-3 py-2.5 text-sm"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="other">Other</option></select></label><Field label="Receipt / reference number" name="reference_number"/><Field label="Additional notes" name="notes"/><div className="sm:col-span-2 xl:col-span-4"><Submit>Save expense record</Submit></div></form></section><section className="mt-4 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Expense recording guide</h2><p className="mt-2 text-sm text-[var(--muted)]">Record cash purchases, ingredients, packaging, wages, fuel, deliveries, electricity, repairs, rent and other business spending. For purchases already recorded through the Purchases module, do not enter the same payment again as an expense—this would double-count it.</p></section></>}

                {module==="finance"&&<><section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Expense tracking</h2><p className="mt-1 text-xs text-[var(--muted)]">Use the dedicated Expenses Register to record and review every business expense.</p><Link href="/expenses" className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[var(--brand)] px-4 py-2.5 text-sm font-semibold text-white">Open expenses register <Plus size={15}/></Link></section><section className="mt-4 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Receive invoice payment</h2><form action={recordPayment} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Invoice" name="sale_id" options={rows.filter(r=>r.id&&Number(r.outstanding)>0).map(r=>({id:String(r.id),name:`${r.invoice_number} · ${lkr(r.outstanding)} due`}))} required/><Field label="Amount (LKR)" name="amount" type="number" step="0.01" required/><label><span className="mb-1.5 block text-xs font-medium">Method</span><select name="payment_method" className="w-full rounded-xl border border-[var(--border)] px-3 py-2.5 text-sm"><option value="cash">Cash</option><option value="bank_transfer">Bank transfer</option><option value="card">Card</option><option value="cheque">Cheque</option></select></label><Field label="Reference" name="reference"/><div className="sm:col-span-2 xl:col-span-4"><Submit>Receive payment</Submit></div></form></section></>}

        {module==="routes"&&<><section className="mt-7 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Create delivery route</h2><form action={createRoute} className="mt-5 grid gap-3 sm:grid-cols-2"><Field label="Route name" name="name" required/><Field label="Description" name="description"/><div className="sm:col-span-2"><Submit>Create route</Submit></div></form></section><section className="mt-4 rounded-2xl border border-[var(--border)] bg-white p-5 sm:p-6"><h2 className="font-semibold">Assign a customer stop</h2><form action={assignRouteStop} className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"><SelectField label="Route" name="route_id" options={routes} required/><SelectField label="Customer / store" name="customer_id" options={customers} required/><Field label="Stop order" name="stop_order" type="number"/><Field label="Visit notes" name="visit_notes"/><div className="sm:col-span-2 xl:col-span-4"><Submit>Save stop</Submit></div></form></section></>}

        <section className="mt-7 overflow-hidden rounded-2xl border border-[var(--border)] bg-white">
          <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4"><div><h2 className="font-semibold">Records</h2><p className="mt-1 text-xs text-[var(--muted)]">{rows.length} records · latest first where applicable</p></div><span className="rounded-full bg-[#edf5f1] px-3 py-1 text-xs font-medium text-[var(--brand)]">Live database</span></div>
          {rows.length===0?<div className="px-5 py-14 text-center"><ClipboardList className="mx-auto text-[#9aa9a0]" size={28}/><p className="mt-3 text-sm font-semibold">No records yet</p><p className="mt-1 text-xs text-[var(--muted)]">New records will appear here when you save them.</p></div>:<div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm"><thead className="bg-[#f8faf9] text-xs text-[var(--muted)]"><tr>{Object.keys(rows[0]).filter(k=>k!=="id").map(k=><th key={k} className="whitespace-nowrap px-4 py-3 font-semibold capitalize">{k.replaceAll("_"," ")}</th>)}</tr></thead><tbody className="divide-y divide-[var(--border)]">{rows.map((row,i)=><tr key={String(row.id??i)} className="hover:bg-[#fbfcfb]">{Object.entries(row).filter(([k])=>k!=="id").map(([k,v])=><td key={k} className="whitespace-nowrap px-4 py-3 text-[#435148]">{k.toLowerCase().includes("amount")||["total","outstanding","sales","collections","expenses","estimated_gross_profit","sale_price","cost_price"].includes(k)?lkr(v):display(v)}</td>)}</tr>)}</tbody></table></div>}
        </section>
        <p className="mt-7 text-xs text-[var(--muted)]">ESMS · Elisha Sweets · LKR · Asia/Colombo</p>
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-[var(--border)] bg-white/95 px-1 py-2 backdrop-blur lg:hidden">{nav.filter(([label])=>["Overview","Sales","Products","Inventory"].includes(label)).map(([label,href,NavIcon])=><Link key={href} href={href} className={`flex flex-col items-center gap-1 py-1 text-[10px] ${href===`/${module}`?"font-semibold text-[var(--brand)]":"text-[var(--muted)]"}`}><NavIcon size={18}/>{label}</Link>)}<Link href="/more" className="flex flex-col items-center gap-1 py-1 text-[10px] text-[var(--muted)]"><Plus size={18}/>More</Link></nav>
    </div>
  </div>;
}
