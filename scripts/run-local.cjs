const { spawnSync } = require("node:child_process");
require("dotenv").config({ path: ".env.development.local", quiet: true });
process.env.NODE_ENV = "production";

function run(entry, ...args) {
  const result = spawnSync(process.execPath, [require.resolve(entry), ...args], {
    stdio: "inherit",
    windowsHide: true,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}

run("next/dist/bin/next", "build");
run("next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3001");
