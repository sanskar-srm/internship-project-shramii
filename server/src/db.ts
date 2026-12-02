import { DatabaseSync } from "node:sqlite";
import type { Order, User, UserRow } from "./types.ts";
export function openDatabase(path: string) {
  const db = new DatabaseSync(path);
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL, role TEXT NOT NULL CHECK(role IN ('ADMIN','AGENT','CUSTOMER')));
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY, customerId INTEGER NOT NULL REFERENCES users(id),
      agentId INTEGER REFERENCES users(id), item TEXT NOT NULL, address TEXT NOT NULL,
      amount INTEGER NOT NULL, currency TEXT NOT NULL DEFAULT 'inr',
      status TEXT NOT NULL DEFAULT 'CREATED' CHECK(status IN ('CREATED','PAID','ASSIGNED','DELIVERED')),
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, paymentIntent TEXT UNIQUE,
      latitude REAL, longitude REAL, locationAt INTEGER);
    CREATE TABLE IF NOT EXISTS demo_payments (
      orderId INTEGER PRIMARY KEY REFERENCES orders(id), reference TEXT UNIQUE NOT NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
    CREATE INDEX IF NOT EXISTS orders_customer ON orders(customerId,id);
    CREATE INDEX IF NOT EXISTS orders_agent ON orders(agentId,status,id);`);
  const columns = db.prepare("PRAGMA table_info(orders)").all();
  if (!columns.some((column) => column.name === "onWayAt"))
    db.exec("ALTER TABLE orders ADD COLUMN onWayAt TEXT");
  return db;
}
export type DB = ReturnType<typeof openDatabase>;
export function userById(db: DB, id: number): User | undefined {
  return db
    .prepare("SELECT id,name,email,role FROM users WHERE id=?")
    .get(id) as unknown as User | undefined;
}
export function userByEmail(db: DB, email: string): UserRow | undefined {
  return db
    .prepare("SELECT * FROM users WHERE email=?")
    .get(email) as unknown as UserRow | undefined;
}
export function orderById(db: DB, id: number): Order | undefined {
  return db.prepare("SELECT * FROM orders WHERE id=?").get(id) as unknown as
    Order | undefined;
}
