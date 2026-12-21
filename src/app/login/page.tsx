import LoginForm from "./login-form";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center px-5 py-12">
      <div className="w-full max-w-md">
        <div className="mb-8 flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-[var(--brand)] text-lg font-bold text-white">E</span>
          <div>
            <p className="font-semibold">Elisha Sweets</p>
            <p className="text-xs text-[var(--muted)]">Management System</p>
          </div>
        </div>
        <div className="rounded-3xl border border-[var(--border)] bg-white p-7 shadow-sm">
          <p className="text-sm font-medium text-[var(--brand)]">WELCOME BACK</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Sign in to ESMS</h1>
          <p className="mt-2 text-sm text-[var(--muted)]">Use your authorized business account to continue.</p>
          <div className="mt-7"><LoginForm /></div>
        </div>
        <p className="mt-6 text-center text-xs text-[var(--muted)]">Secure access · Asia/Colombo · LKR</p>
      </div>
    </main>
  );
}
