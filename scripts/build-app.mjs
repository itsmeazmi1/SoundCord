import { execSync } from "node:child_process";

function run(cmd) {
  execSync(cmd, { stdio: "inherit" });
}

run("npx prisma generate");

const dbUrl = process.env.DATABASE_URL || "";
if (process.env.VERCEL && dbUrl.startsWith("postgres")) {
  console.log("Pushing Prisma schema to PostgreSQL...");
  run("npx prisma db push --skip-generate");
}

run("npx next build");
