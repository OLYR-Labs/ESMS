"use client";

export default function ErrorPage({error,reset}:{error:Error & {digest?:string};reset:()=>void}){
  return <main className="grid min-h-[70vh] place-items-center px-5 py-12">
    <section className="w-full max-w-md rounded-3xl border border-[var(--border)] bg-white p-7 text-center shadow-sm">
      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-rose-50 text-rose-600">!</span>
      <h1 className="mt-5 text-xl font-semibold">We couldn&apos;t complete that request</h1>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{error.message || "An unexpected error occurred. Your changes may not have been saved."}</p>
      <button onClick={()=>reset()} className="mt-6 rounded-xl bg-[var(--brand)] px-5 py-2.5 text-sm font-semibold text-white">Try again</button>
    </section>
  </main>;
}
