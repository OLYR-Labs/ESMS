import { loadEnvConfig } from "@next/env";

// Load the same .env files that Next.js uses before importing modules that
// read DATABASE_URL or Better Auth settings at module initialization time.
loadEnvConfig(process.cwd());

async function main() {
  const [{ auth }, { db }] = await Promise.all([
    import("../src/lib/auth"),
    import("../src/lib/db"),
  ]);

  try {
    const name = process.env.OWNER_NAME?.trim();
    const email = process.env.OWNER_EMAIL?.trim().toLowerCase();
    const password = process.env.OWNER_PASSWORD;

    if (process.env.ESMS_ALLOW_SIGNUP !== "true") {
      throw new Error("For this one-time setup only, set ESMS_ALLOW_SIGNUP=true.");
    }
    if (!name || !email || !password || password.length < 12) {
      throw new Error("Set OWNER_NAME, OWNER_EMAIL and OWNER_PASSWORD (at least 12 characters).");
    }

    const result = await auth.api.signUpEmail({
      body: { name, email, password },
    });

    if (!result.user?.id) {
      throw new Error("Better Auth did not return a newly created user.");
    }

    await db.query(
      'update "user" set role = $1, "isActive" = true where id = $2',
      ["owner", result.user.id],
    );

    console.log(`Created ESMS owner account for ${email}.`);
  } finally {
    await db.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Owner setup failed.");
  process.exitCode = 1;
});
