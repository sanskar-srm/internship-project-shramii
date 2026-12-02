import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { openDatabase } from "./db.ts";
import { hashPassword } from "./auth.ts";
import { email, text } from "./validation.ts";
const db = openDatabase(process.env.DATABASE_PATH ?? "shramii.db");
const accounts = ["ADMIN", "AGENT"].map((role) => {
  const address = email(
    process.env[`SEED_${role}_EMAIL`] || `${role.toLowerCase()}@shramii.local`,
  );
  const password = text(
    process.env[`SEED_${role}_PASSWORD`] ||
      randomBytes(12).toString("base64url"),
    "Password",
    8,
    128,
  );
  db.prepare(
    `INSERT INTO users(name,email,password,role) VALUES(?,?,?,?) ON CONFLICT(email) DO UPDATE SET name=excluded.name,password=excluded.password,role=excluded.role`,
  ).run(`Demo ${role.toLowerCase()}`, address, hashPassword(password), role);
  return { role, email: address, password };
});
writeFileSync("local-credentials.json", JSON.stringify(accounts, null, 2), {
  mode: 0o600,
});
console.info(
  "Local test-role credentials saved to ignored server/local-credentials.json. Reseeding resets these passwords.",
);
db.close();
