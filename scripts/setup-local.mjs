import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const root = new URL("../", import.meta.url);
for (const directory of ["server", "mobile"]) {
  const target = new URL(`${directory}/.env`, root);
  if (existsSync(target)) continue;
  let contents = readFileSync(
    new URL(`${directory}/.env.example`, root),
    "utf8",
  );
  if (directory === "server")
    contents = contents.replace(
      /^JWT_SECRET=.*$/m,
      `JWT_SECRET=${randomBytes(48).toString("hex")}`,
    );
  writeFileSync(target, contents, { mode: 0o600 });
  console.info(`Created ${fileURLToPath(target)}. Add your test keys locally.`);
}
