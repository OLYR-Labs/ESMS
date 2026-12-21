"use client";

import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export default function SignOutButton(){
  const router=useRouter();
  return <button type="button" onClick={async()=>{
    await authClient.signOut();
    router.replace("/login");
    router.refresh();
  }} className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-white px-3 py-2 text-xs font-semibold text-[#526174] transition hover:bg-[#f6f8fc]">
    <LogOut size={15}/> Sign out
  </button>;
}
