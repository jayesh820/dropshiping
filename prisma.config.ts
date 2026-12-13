// Prisma configuration
import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Use session-mode (port 5432) for migrations — transaction-mode (6543) doesn't support DDL
    url: process.env["DIRECT_URL"],
  },
});
