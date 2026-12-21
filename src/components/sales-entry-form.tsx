"use client";

import { useState } from "react";
import { createSale } from "@/app/actions";

type Product = { id: string; name: string; sale_price: string; unit: string };
type Customer = { id: string; name: string; customer_type: string };

function money(value: number) {
  return new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    maximumFractionDigits: 2,
  }).format(value);
}

export default function SalesEntryForm({
  products,
  customers,
}: {
  products: Product[];
  customers: Customer[];
}) {
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [customerMode, setCustomerMode] = useState<"store" | "walk_in">("store");
  const [customerName, setCustomerName] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");

  const product = products.find((item) => item.id === productId);
  const unitPrice = product ? Number(product.sale_price) : 0;
  const qty = Number(quantity);
  const total = Number.isFinite(qty) && qty > 0 ? unitPrice * qty : 0;

  function chooseCustomer(name: string) {
    setCustomerName(name);
    const match = customers.find(
      (customer) => customer.name.trim().toLocaleLowerCase() === name.trim().toLocaleLowerCase(),
    );
    setCustomerId(match?.id ?? "");
  }

  function changeCustomerMode(mode: "store" | "walk_in") {
    setCustomerMode(mode);
    setCustomerName("");
    setCustomerId("");
    if (mode === "walk_in" && paymentMethod === "bill") setPaymentMethod("cash");
  }

  return (
    <form action={createSale} className="mt-5 space-y-5">
      <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#f3f7f5] p-1 sm:max-w-sm">
        <button
          type="button"
          onClick={() => changeCustomerMode("store")}
          className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${customerMode === "store" ? "bg-white text-[var(--brand)] shadow-sm" : "text-[#66736d]"}`}
        >
          Store customer
        </button>
        <button
          type="button"
          onClick={() => changeCustomerMode("walk_in")}
          className={`rounded-lg px-3 py-2.5 text-sm font-semibold transition ${customerMode === "walk_in" ? "bg-white text-[var(--brand)] shadow-sm" : "text-[#66736d]"}`}
        >
          Walk-in customer
        </button>
      </div>

      {customerMode === "store" && (
        <div className="max-w-xl">
          <label htmlFor="sales-store" className="mb-1.5 block text-sm font-medium text-[#58665f]">
            Store name
          </label>
          <input
            id="sales-store"
            list="esms-sales-stores"
            value={customerName}
            onChange={(event) => chooseCustomer(event.target.value)}
            placeholder="Type the store name (new or existing)"
            autoComplete="off"
            required
            className="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-sm outline-none transition focus:border-[var(--brand)] focus:ring-2 focus:ring-[#dcefe7]"
          />
          <datalist id="esms-sales-stores">
            {customers.map((customer) => (
              <option key={customer.id} value={customer.name} />
            ))}
          </datalist>
          <input type="hidden" name="customer_id" value={customerId} />
          {customerName && !customerId && (
            <p className="mt-1.5 text-xs text-[#66736d]">New store — it will be created automatically when you complete this sale.</p>
          )}
        </div>
      )}
      {customerMode === "walk_in" && <input type="hidden" name="customer_id" value="" />}

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
        <label className="block min-w-0">
          <span className="mb-1.5 block text-sm font-medium text-[#58665f]">Product</span>
          <select
            name="product_id"
            value={productId}
            onChange={(event) => setProductId(event.target.value)}
            required
            className="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-sm outline-none focus:border-[var(--brand)]"
          >
            <option value="" disabled>Select a product</option>
            {products.map((item) => (
              <option key={item.id} value={item.id}>{item.name}</option>
            ))}
          </select>
          {products.length === 0 && <span className="mt-1 block text-xs text-amber-700">Add an active finished product before recording a sale.</span>}
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-[#58665f]">Quantity{product ? ` (${product.unit})` : ""}</span>
          <input
            name="quantity"
            type="number"
            min="0.001"
            step="0.001"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            required
            className="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-sm outline-none focus:border-[var(--brand)]"
          />
        </label>
      </div>

      <div className="grid gap-4 rounded-2xl bg-[#f6f9f7] p-4 sm:grid-cols-2">
        <div>
          <p className="text-xs font-medium text-[#66736d]">Saved selling price</p>
          <p className="mt-1 text-lg font-semibold text-[#26352d]">{product ? money(unitPrice) : "Select a product"}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-[#66736d]">Sale total</p>
          <p className="mt-1 text-2xl font-bold tracking-tight text-[var(--brand)]">{money(total)}</p>
        </div>
      </div>

      <div className="max-w-xl">
        <label htmlFor="sales-payment-method" className="mb-1.5 block text-sm font-medium text-[#58665f]">
          Payment method
        </label>
        <select
          id="sales-payment-method"
          name="payment_method"
          value={paymentMethod}
          onChange={(event) => setPaymentMethod(event.target.value)}
          className="w-full rounded-xl border border-[var(--border)] bg-white px-4 py-3 text-sm outline-none focus:border-[var(--brand)]"
        >
          <option value="cash">Cash</option>
          <option value="bank_transfer">Bank transfer</option>
          <option value="cheque">Cheque</option>
          {customerMode === "store" && <option value="bill">Bill (pay later)</option>}
        </select>
        {paymentMethod === "bill" && (
          <p className="mt-1.5 text-xs text-[#66736d]">This sale will be added to the selected store&apos;s outstanding balance. No payment will be recorded today.</p>
        )}
      </div>

      <input type="hidden" name="customer_mode" value={customerMode} />
      <input type="hidden" name="customer_name" value={customerMode === "store" ? customerName : ""} />
      <button
        type="submit"
        disabled={!productId || !Number.isFinite(qty) || qty <= 0 || !unitPrice || (customerMode === "store" && !customerName.trim()) || (paymentMethod === "bill" && customerMode !== "store")}
        className="inline-flex w-full items-center justify-center rounded-xl bg-[var(--brand)] px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[var(--brand-dark)] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
      >
        Complete Sale
      </button>
    </form>
  );
}
