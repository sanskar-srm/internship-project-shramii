// Runs the real Express middleware and SQLite without opening a TCP connection.
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { IncomingMessage, ServerResponse } from "node:http";
import { Duplex } from "node:stream";
import { once } from "node:events";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { hashPassword, issueToken } from "../src/auth.ts";
import type { Intent, Payments } from "../src/stripe.ts";
import type { User } from "../src/types.ts";
const db = openDatabase(":memory:");
const secret = "in-process-tests-only-abcdefghijklmnopqrstuvwxyz";
for (const role of ["ADMIN", "AGENT", "CUSTOMER", "CUSTOMER"])
  db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)").run(
    role,
    `${role.toLowerCase()}${role === "CUSTOMER" ? Math.random() : ""}@test.local`,
    hashPassword("test-password"),
    role,
  );
const tokens = [1, 2, 3, 4].map((id) =>
  issueToken(
    db.prepare("SELECT * FROM users WHERE id=?").get(id) as unknown as User,
    secret,
  ),
);
let intent: Intent = {
  id: "pi_test",
  client_secret: "secret_test",
  amount: 19900,
  currency: "inr",
  livemode: false,
  status: "requires_payment_method",
  metadata: { orderId: "1" },
};
const payments: Payments = {
  create: async (id, amount) => {
    intent = { ...intent, amount, metadata: { orderId: String(id) } };
    return intent;
  },
  retrieve: async () => intent,
};
const instance = createApp(db, secret, payments);
after(() => {
  instance.closeSockets();
  db.close();
});
async function inject(path: string, id?: number, body?: unknown) {
  const chunks: Buffer[] = [];
  const socket = new Duplex({
    read() {},
    write(chunk, _encoding, done) {
      chunks.push(Buffer.from(chunk));
      done();
    },
  });
  const req = new IncomingMessage(socket as never);
  req.url = path;
  req.method = body === undefined ? "GET" : "POST";
  req.complete = true;
  const serialized = body === undefined ? "" : JSON.stringify(body);
  req.headers = {
    "content-type": "application/json",
    "content-length": String(Buffer.byteLength(serialized)),
    ...(id ? { authorization: `Bearer ${tokens[id - 1]}` } : {}),
  };
  const res = new ServerResponse(req);
  res.assignSocket(socket as never);
  const finished = once(res, "finish");
  instance.app(req, res);
  if (serialized) req.push(serialized);
  req.push(null);
  await finished;
  const raw = Buffer.concat(chunks).toString();
  const payload = raw.slice(raw.indexOf("\r\n\r\n") + 4);
  return {
    status: res.statusCode,
    data: JSON.parse(payload) as Record<string, unknown>,
  };
}
test("Express/SQLite login, signup validation and customer-only signup", async () => {
  assert.equal(
    (
      await inject("/auth/login", undefined, {
        email: "admin@test.local",
        password: "test-password",
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await inject("/auth/login", undefined, {
        email: "admin@test.local",
        password: "wrong",
      })
    ).status,
    401,
  );
  assert.equal(
    (
      await inject("/auth/signup", undefined, {
        name: "X",
        email: "bad",
        password: "tiny",
      })
    ).status,
    400,
  );
  const signup = await inject("/auth/signup", undefined, {
    name: "Customer",
    email: "new@test.local",
    password: "test-password",
    role: "ADMIN",
  });
  assert.equal(signup.status, 201);
  assert.equal((signup.data.user as User).role, "CUSTOMER");
});
test("Express/SQLite role, ownership, payment and full status chain", async () => {
  assert.equal((await inject("/orders")).status, 401);
  assert.equal((await inject("/agents", 3)).status, 403);
  const created = await inject("/orders", 3, {
    item: "Books",
    address: "10 Campus Road",
    amount: 1,
  });
  assert.equal(created.status, 201);
  assert.equal(created.data.amount, 19900);
  const path = `/orders/${created.data.id}`;
  assert.equal((await inject(path, 4)).status, 403);
  assert.equal((await inject("/orders/1oops", 3)).status, 400);
  assert.equal((await inject("/orders?page=-1", 3)).status, 400);
  assert.equal((await inject(`${path}/assign`, 1, { agentId: 2 })).status, 409);
  assert.equal((await inject(`${path}/payment`, 3, {})).status, 200);
  assert.equal((await inject(`${path}/verify-payment`, 3, {})).status, 409);
  intent.status = "succeeded";
  intent.amount = 1;
  assert.equal((await inject(`${path}/verify-payment`, 3, {})).status, 409);
  intent.amount = 19900;
  intent.livemode = true;
  assert.equal((await inject(`${path}/verify-payment`, 3, {})).status, 409);
  intent.livemode = false;
  for (let i = 0; i < 2; i++)
    assert.equal(
      (await inject(`${path}/verify-payment`, 3, {})).data.status,
      "PAID",
    );
  assert.equal((await inject(`${path}/assign`, 1, { agentId: 3 })).status, 400);
  assert.equal(
    (await inject(`${path}/assign`, 1, { agentId: 2 })).data.status,
    "ASSIGNED",
  );
  assert.equal((await inject(`${path}/deliver`, 3, {})).status, 403);
  assert.equal(
    (await inject(`${path}/deliver`, 2, {})).data.status,
    "DELIVERED",
  );
  assert.equal((await inject(`${path}/deliver`, 2, {})).status, 409);
  assert.equal(
    (await inject(`${path}/verify-payment`, 3, {})).data.status,
    "DELIVERED",
  );
});
