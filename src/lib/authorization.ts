import { headers } from "next/headers";
import { auth } from "@/lib/auth";

export const APP_ROLES = ["owner", "manager", "sales_employee"] as const;
export type AppRole = (typeof APP_ROLES)[number];

export async function getCurrentSession() {
  return auth.api.getSession({ headers: await headers() });
}

export async function requireActiveSession() {
  const session = await getCurrentSession();
  if (!session || !session.user.isActive) {
    throw new Error("Unauthorized: an active ESMS session is required.");
  }
  return session;
}

export async function requireRole(...allowedRoles: AppRole[]) {
  const session = await requireActiveSession();
  if (!allowedRoles.includes(session.user.role as AppRole)) {
    throw new Error("Forbidden: your ESMS role does not permit this action.");
  }
  return session;
}
