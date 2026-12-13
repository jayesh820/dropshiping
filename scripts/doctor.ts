// ============================================
// Local environment doctor
// ============================================
// Checks the things that silently break local sign-in, and says exactly what
// to run to fix each one.
//
//   npx tsx scripts/doctor.ts
//
// Written after a real incident: `supabase/config.toml` was edited *after*
// `supabase start`, so the running auth container kept the old SITE_URL
// (127.0.0.1 vs localhost). Every layer passed in isolation, but the browser
// could not hold a session — because cookies are per-origin.
// ============================================

import "dotenv/config";
import { execSync } from "node:child_process";

type Check = { name: string; ok: boolean; detail: string; fix?: string };
const checks: Check[] = [];

function sh(cmd: string): string {
  try {
    return execSync(cmd, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? "").replace(/\/+$/, "");
const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const dbUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "";

// 1. Local-only guard — never let dev point at a hosted project.
const isLocal = /(127\.0\.0\.1|localhost)/.test(dbUrl);
checks.push({
  name: "Database is local",
  ok: isLocal,
  detail: isLocal ? new URL(dbUrl).host : "points at a REMOTE database",
  fix: "Repoint DATABASE_URL/DIRECT_URL at local Docker Supabase before doing anything else.",
});

// 2. Docker + containers running.
const dockerOk = sh("docker info --format {{.ServerVersion}}") !== "";
checks.push({
  name: "Docker daemon running",
  ok: dockerOk,
  detail: dockerOk ? "up" : "not reachable",
  fix: "Start Docker Desktop, then: npx supabase start",
});

// Scope to THIS project: another local Supabase stack may also be running,
// and a two-line container name breaks every `docker exec` below.
const projectRef = "tryrix-web";
const authContainer = sh(
  `docker ps --filter "name=supabase_auth_${projectRef}" --format "{{.Names}}"`
)
  .split(/\r?\n/)[0]
  .trim();
checks.push({
  name: "Supabase stack running",
  ok: authContainer !== "",
  detail: authContainer || "no supabase containers found",
  fix: "npx supabase start",
});

// 3. THE ONE THAT BIT US: container SITE_URL must match the app origin,
//    because auth cookies are scoped per-origin and localhost !== 127.0.0.1.
if (authContainer) {
  const env = sh(`docker exec ${authContainer} printenv`);
  const siteUrl = env.match(/GOTRUE_SITE_URL=(.*)/)?.[1]?.trim() ?? "";
  const matches = siteUrl !== "" && appUrl !== "" && siteUrl === appUrl;
  checks.push({
    name: "Auth SITE_URL matches NEXT_PUBLIC_APP_URL",
    ok: matches,
    detail: matches
      ? siteUrl
      : `container="${siteUrl}" vs app="${appUrl}"  (cookies are per-origin: localhost !== 127.0.0.1)`,
    fix: "Edit supabase/config.toml, then RESTART so it takes effect: npx supabase stop && npx supabase start",
  });
}

// 4. Anon key in .env must match the running stack, or every client call 401s.
if (supabaseUrl && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
  // curl's -w "%{http_code}" gets mangled by shell escaping on Windows, so
  // check the body instead: /auth/v1/health returns JSON naming the service.
  const body = sh(
    `curl -s --max-time 5 "${supabaseUrl}/auth/v1/health" -H "apikey: ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}"`
  );
  const reachable = body.includes("version") || body.includes("GoTrue") || body.includes("name");
  checks.push({
    name: "Supabase API reachable with the .env anon key",
    ok: reachable,
    detail: reachable
      ? `${supabaseUrl}/auth/v1/health responded`
      : `${supabaseUrl}/auth/v1/health -> no/invalid response`,
    fix: "Re-copy ANON_KEY from `npx supabase start` output into .env (it changes if the stack is recreated).",
  });
}

// 5. At least one ADMIN exists, else /admin bounces every signed-in user.
if (isLocal && authContainer) {
  const dbContainer = sh(
    `docker ps --filter "name=supabase_db_${projectRef}" --format "{{.Names}}"`
  )
    .split(/\r?\n/)[0]
    .trim();
  if (dbContainer) {
    const admins = sh(
      `docker exec ${dbContainer} psql -U postgres -d postgres -t -A -c "SELECT email FROM users WHERE role='ADMIN';"`
    );
    checks.push({
      name: "An ADMIN user exists",
      ok: admins !== "",
      detail: admins || "no admin rows",
      fix: 'npm run create-admin -- <verified-email>',
    });
  }
}

// ── Report ──
console.log("\nLocal environment check\n" + "─".repeat(60));
let failed = 0;
for (const c of checks) {
  console.log(`${c.ok ? "PASS" : "FAIL"}  ${c.name}`);
  console.log(`      ${c.detail}`);
  if (!c.ok) {
    failed++;
    if (c.fix) console.log(`      fix: ${c.fix}`);
  }
}
console.log("─".repeat(60));
console.log(
  failed === 0
    ? "All checks passed — sign-in should work.\n"
    : `${failed} problem${failed === 1 ? "" : "s"} found.\n`
);
process.exit(failed === 0 ? 0 : 1);
