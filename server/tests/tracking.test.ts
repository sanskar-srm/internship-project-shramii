// Exercises the production WebSocket message handlers in-process; TCP upgrade is
// covered separately by app.test.ts, which requires local socket permission.
import { EventEmitter } from "node:events";
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { hashPassword, issueToken } from "../src/auth.ts";
import type { Order, User } from "../src/types.ts";
const db = openDatabase(":memory:");
const secret = "tracking-tests-only-secret-abcdefghijklmnopqrstuvwxyz";
for (const role of ["CUSTOMER", "CUSTOMER", "AGENT", "AGENT"])
  db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)").run(
    role,
    `${db.prepare("SELECT count(*) as n FROM users").get()!.n}@test.local`,
    hashPassword("test-only"),
    role,
  );
db.prepare(
  "INSERT INTO orders(customerId,agentId,item,address,amount,status) VALUES(1,3,'Books','Campus road',19900,'ASSIGNED')",
).run();
const instance = createApp(db, secret, {
  create: async () => {
    throw new Error("Unused");
  },
  retrieve: async () => {
    throw new Error("Unused");
  },
});
class Client extends EventEmitter {
  readyState = 1;
  messages: { type: string; order: Order }[] = [];
  code = 0;
  send(raw: string) {
    this.messages.push(JSON.parse(raw));
  }
  close(code = 1000) {
    this.code = code;
    this.readyState = 3;
    this.emit("close");
  }
  frame(data: unknown) {
    this.emit("message", Buffer.from(JSON.stringify(data)));
  }
}
const clients: Client[] = [];
function client(id: number, lifetime = 3600) {
  const socket = new Client();
  clients.push(socket);
  instance.wss.emit("connection", socket);
  const user = db
    .prepare("SELECT * FROM users WHERE id=?")
    .get(id) as unknown as User;
  socket.frame({
    type: "auth",
    token: issueToken(user, secret, lifetime),
    orderId: 1,
  });
  return socket;
}
after(() => {
  for (const socket of clients) socket.close();
  instance.closeSockets();
  db.close();
});
test("tracking authentication rejects foreign customers, unassigned agents and expired JWTs", () => {
  assert.equal(client(2).code, 1008);
  assert.equal(client(4).code, 1008);
  assert.equal(client(1, -1).code, 1008);
});
test("authorized agent broadcasts GPS, persists latest point and stops after delivery", () => {
  const customer = client(1);
  const agent = client(3);
  assert.equal(customer.messages[0].order.latitude, null);
  agent.frame({ type: "location", latitude: 28.6, longitude: 77.2 });
  assert.equal(customer.messages.at(-1)?.order.latitude, 28.6);
  assert.equal(client(1).messages[0].order.longitude, 77.2);
  const invalid = client(3);
  invalid.frame({ type: "location", latitude: 100, longitude: 0 });
  assert.equal(invalid.code, 1008);
  customer.frame({ type: "location", latitude: 0, longitude: 0 });
  assert.equal(customer.code, 1008);
  db.prepare("UPDATE orders SET status='DELIVERED' WHERE id=1").run();
  agent.frame({ type: "location", latitude: 28.61, longitude: 77.21 });
  assert.equal(agent.code, 1008);
});
