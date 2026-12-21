import { headers } from "next/headers";
import { auth } from "./auth";

export type WorkspaceUser = {
  id: string;
  name: string;
  email: string;
  role: string;
};

export async function requireWorkspaceUser(): Promise<WorkspaceUser> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user) throw new Error("Your session has expired. Please sign in again.");
  const user = session.user as typeof session.user & { role?: string; isActive?: boolean };
  if (user.isActive === false) throw new Error("This account is inactive.");
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role ?? "sales_employee",
  };
}

export async function requireManager() {
  const user = await requireWorkspaceUser();
  if (!["owner", "admin", "manager"].includes(user.role)) {
    throw new Error("You do not have permission to perform this operation.");
  }
  return user;
}
