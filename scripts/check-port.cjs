// A second build would replace the assets of a running production server.
const server = require("node:net").createServer();
server.once("error", (error) => {
  if (error.code !== "EADDRINUSE") throw error;
  console.error("Port 3001 is in use. Check http://localhost:3001 before restarting.");
  process.exitCode = 1;
});
server.listen(3001, "127.0.0.1", () => server.close());
