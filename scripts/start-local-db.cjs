const { existsSync, readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { spawnSync } = require("node:child_process");

function run(command, args, check = true) {
  const result = spawnSync(command, args, { stdio: "inherit", windowsHide: true });
  if (result.error) throw result.error;
  if (check && result.status !== 0) process.exit(result.status || 1);
  return result.status;
}

const root = resolve(".local-postgres");
const data = resolve(root, "data");
const file = ".env.development.local";
const dotenv = require("dotenv");
const url = process.env.DATABASE_URL || [file, ".env.local", ".env"]
  .map((path) => existsSync(path) && dotenv.parse(readFileSync(path)).DATABASE_URL)
  .find(Boolean);
if (!url) throw new Error("Set DATABASE_URL before starting the store.");
if (url && new URL(url).host === "127.0.0.1:54432") {
  const ctl = resolve(root, "node_modules/@embedded-postgres/windows-x64/native/bin/pg_ctl.exe");
  if (!existsSync(ctl) || !existsSync(resolve(data, "PG_VERSION"))) {
    throw new Error("Missing standalone PostgreSQL installation or data in .local-postgres");
  }
  const client = new (require("pg").Client)({ connectionString: url, connectionTimeoutMillis: 3000 });
  client.connect().then(() => client.end()).catch((error) => {
    if (error.code !== "ECONNREFUSED") throw error;
    const status = run(ctl, ["-D", data, "status"], false);
    if (status !== 3) throw new Error("PostgreSQL is unavailable. Check .local-postgres/postgres.log");
    run(ctl, ["-D", data, "-l", resolve(root, "postgres.log"),
      "-o", "-h 127.0.0.1 -p 54432", "-w", "start"]);
  });
} else if (["localhost:54422", "127.0.0.1:54422"].includes(new URL(url).host)) {
  run("docker", ["desktop", "start"]);
  // Use npm's CLI directly so Windows does not need a shell to execute npx.
  run(process.execPath, [process.env.npm_execpath, "exec", "--yes", "--", "supabase@3.6.0", "start"]);
}
