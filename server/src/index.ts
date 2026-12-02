import { createApp } from "./app.ts";
import { openDatabase } from "./db.ts";
import { stripePayments } from "./stripe.ts";
const db = openDatabase(process.env.DATABASE_PATH ?? "shramii.db");
const { server, closeSockets } = createApp(
  db,
  process.env.JWT_SECRET ?? "",
  stripePayments(process.env.STRIPE_SECRET_KEY ?? ""),
  { demoPayments: process.env.DEMO_PAYMENTS === "true" },
);
const port = Number(process.env.PORT ?? 3000);
server.on("error", (error: NodeJS.ErrnoException) => {
  closeSockets();
  db.close();
  console.error(
    error.code === "EADDRINUSE"
      ? `Port ${port} is already in use. Stop the existing server, or change PORT in server/.env and the port in EXPO_PUBLIC_API_URL in mobile/.env.`
      : `Server could not start: ${error.message}`,
  );
  process.exitCode = 1;
});
server.listen(port, process.env.HOST ?? "0.0.0.0", () =>
  console.info(`Shramii API listening on port ${port}`),
);
for (const event of ["SIGINT", "SIGTERM"])
  process.on(event, () => {
    closeSockets();
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
