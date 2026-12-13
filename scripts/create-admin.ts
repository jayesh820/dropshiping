// Promote only a verified Supabase identity. No password is accepted or reset.
import { config } from "dotenv";
import { Client } from "pg";

config({ path: [".env.development.local", ".env.local", ".env"], quiet: true });

async function main() {
  const email = process.argv[2]?.trim().toLowerCase();
  if (!email || !email.includes("@") || process.argv.length !== 3) {
    throw new Error("Usage: npm run create-admin -- <verified-email>");
  }
  const url = process.env.DIRECT_URL;
  if (!url) throw new Error("Set DIRECT_URL for the store database.");
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    const result = await client.query(
      `UPDATE public.users AS profile SET role = 'ADMIN'
       FROM auth.users AS identity
       WHERE identity.id::text = profile."supabaseId"
         AND lower(identity.email) = $1 AND lower(profile.email) = $1
         AND identity.email_confirmed_at IS NOT NULL
         AND identity.deleted_at IS NULL`,
      [email],
    );
    if (result.rowCount !== 1) throw new Error("Verify the email and sign in to the store before promotion.");
    console.log("Admin access verified. Sign in and open /admin.");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
