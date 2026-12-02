import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import WebSocket from "ws";
import { createApp } from "../src/app.ts";
import { openDatabase } from "../src/db.ts";
import { hashPassword, issueToken } from "../src/auth.ts";
import type { Intent, Payments } from "../src/stripe.ts";
import type { Order, User } from "../src/types.ts";
const db = openDatabase(":memory:");
const secret = "test-only-secret-not-a-demo-credential-123456789";
const password = "only-a-test-password";
for (const role of ["ADMIN", "AGENT", "AGENT", "CUSTOMER", "CUSTOMER"])
  db.prepare("INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)").run(
    role,
    `user${Number(db.prepare("SELECT count(*) as n FROM users").get()!.n) + 1}@test.local`,
    hashPassword(password),
    role,
  );
const user = (id: number) =>
  db
    .prepare("SELECT id,name,email,role FROM users WHERE id=?")
    .get(id) as unknown as User;
const tokens = new Map(
  [1, 2, 3, 4, 5].map((id) => [id, issueToken(user(id), secret)]),
);
const intents = new Map<string, Intent>();
const payments: Payments = {
  async create(orderId, amount) {
    const intent = {
      id: `pi_${orderId}`,
      client_secret: "test_client_secret",
      amount,
      currency: "inr",
      status: "requires_payment_method",
      livemode: false,
      metadata: { orderId: String(orderId) },
    };
    intents.set(intent.id, intent);
    return intent;
  },
  async retrieve(id) {
    const intent = intents.get(id);
    if (!intent) throw new Error("Missing intent");
    return intent;
  },
};
const instance = createApp(db, secret, payments);
let base = "";
before(async () => {
  instance.server.listen(0, "127.0.0.1");
  await once(instance.server, "listening");
  const addr = instance.server.address();
  assert.ok(addr && typeof addr !== "string");
  base = `http://127.0.0.1:${addr.port}`;
});
after(async () => {
  instance.closeSockets();
  await new Promise<void>((resolve) => instance.server.close(() => resolve()));
  db.close();
});
async function api(path: string, id?: number, body?: unknown, token?: string) {
  return fetch(base + path, {
    method: body === undefined ? "GET" : "POST",
    headers: {
      "Content-Type": "application/json",
      ...(id ? { Authorization: `Bearer ${token ?? tokens.get(id)}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
async function createOrder() {
  const response = await api("/orders", 4, {
    item: "Books",
    address: "10 Campus Road",
    amount: 1,
  });
  assert.equal(response.status, 201);
  return (await response.json()) as Order;
}
async function paidOrder() {
  const order = await createOrder();
  await api(`/orders/${order.id}/payment`, 4, {});
  intents.get(`pi_${order.id}`)!.status = "succeeded";
  assert.equal(
    (await api(`/orders/${order.id}/verify-payment`, 4, {})).status,
    200,
  );
  return order;
}
function connect(orderId: number, id: number, token?: string) {
  const socket = new WebSocket(base.replace("http", "ws") + "/tracking");
  socket.on("open", () =>
    socket.send(
      JSON.stringify({ type: "auth", token: token ?? tokens.get(id), orderId }),
    ),
  );
  return socket;
}
test("login success and failure; passwords never leave server", async () => {
  const response = await api("/auth/login", undefined, {
    email: "user4@test.local",
    password,
  });
  assert.equal(response.status, 200);
  const data = (await response.json()) as {
    token: string;
    user: User & { password?: string };
  };
  assert.ok(data.token);
  assert.equal(data.user.password, undefined);
  assert.equal(
    (
      await api("/auth/login", undefined, {
        email: "user4@test.local",
        password: "wrong",
      })
    ).status,
    401,
  );
});
test("signup always creates CUSTOMER even if role is supplied", async () => {
  const response = await api("/auth/signup", undefined, {
    email: "new@test.local",
    password,
    name: "New user",
    role: "ADMIN",
  });
  assert.equal(response.status, 201);
  assert.equal(
    ((await response.json()) as { user: User }).user.role,
    "CUSTOMER",
  );
});
test("JWT rejection: expired and malformed tokens", async () => {
  assert.equal((await api("/orders", 4, undefined, "broken")).status, 401);
  assert.equal(
    (await api("/orders", 4, undefined, issueToken(user(4), secret, -5)))
      .status,
    401,
  );
  assert.equal((await api("/orders")).status, 401);
});
test("REST rejects wrong role, ownership and invalid ID", async () => {
  const order = await createOrder();
  assert.equal(order.amount, 19900);
  assert.equal((await api("/agents", 4)).status, 403);
  assert.equal(
    (await api("/orders", 2, { item: "Books", address: "Campus Road" })).status,
    403,
  );
  assert.equal((await api(`/orders/${order.id}`, 5)).status, 403);
  assert.equal((await api("/orders/1abc", 4)).status, 400);
  assert.equal((await api("/orders?page=-1", 4)).status, 400);
});
test("strict status chain and idempotent payment verification", async () => {
  const order = await createOrder();
  const url = `/orders/${order.id}`;
  assert.equal((await api(`${url}/assign`, 1, { agentId: 2 })).status, 409);
  assert.equal((await api(`${url}/payment`, 4, {})).status, 200);
  assert.equal((await api(`${url}/verify-payment`, 4, {})).status, 409);
  const intent = intents.get(`pi_${order.id}`)!;
  intent.status = "succeeded";
  intent.amount = 1;
  assert.equal((await api(`${url}/verify-payment`, 4, {})).status, 409);
  intent.amount = 19900;
  intent.livemode = true;
  assert.equal((await api(`${url}/verify-payment`, 4, {})).status, 409);
  intent.livemode = false;
  for (let i = 0; i < 2; i++)
    assert.equal((await api(`${url}/verify-payment`, 4, {})).status, 200);
  assert.equal((await api(`${url}/assign`, 1, { agentId: 4 })).status, 400);
  assert.equal((await api(`${url}/assign`, 1, { agentId: 2 })).status, 200);
  assert.equal((await api(`${url}/deliver`, 3, {})).status, 403);
  assert.equal((await api(`${url}/deliver`, 2, {})).status, 200);
  assert.equal((await api(`${url}/deliver`, 2, {})).status, 409);
  assert.equal(
    ((await (await api(`${url}/verify-payment`, 4, {})).json()) as Order)
      .status,
    "DELIVERED",
  );
});
test("WebSocket rejects another customer, unassigned agent and expired token", async () => {
  const order = await createOrder();
  for (const [id, token] of [
    [5, undefined],
    [2, undefined],
    [4, issueToken(user(4), secret, -5)],
  ] as const) {
    const socket = connect(order.id, id, token);
    const [code] = await once(socket, "close");
    assert.equal(code, 1008);
  }
});
test("assigned agent sends GPS, customer receives it and latest point persists; customer cannot publish", async () => {
  const order = await paidOrder();
  await api(`/orders/${order.id}/assign`, 1, { agentId: 2 });
  const customer = connect(order.id, 4);
  await once(customer, "message");
  const agent = connect(order.id, 2);
  await once(agent, "message");
  const update = once(customer, "message");
  agent.send(
    JSON.stringify({ type: "location", latitude: 28.6, longitude: 77.2 }),
  );
  const [raw] = await update;
  const data = JSON.parse(String(raw)) as { order: Order };
  assert.equal(data.order.latitude, 28.6);
  assert.equal(
    ((await (await api(`/orders/${order.id}`, 4)).json()) as Order).longitude,
    77.2,
  );
  const denied = once(customer, "close");
  customer.send(
    JSON.stringify({ type: "location", latitude: 0, longitude: 0 }),
  );
  assert.equal((await denied)[0], 1008);
  agent.close();
  await once(agent, "close");
});
test("coordinates outside GPS bounds and updates after delivery are rejected", async () => {
  const order = await paidOrder();
  await api(`/orders/${order.id}/assign`, 1, { agentId: 2 });
  const bad = connect(order.id, 2);
  await once(bad, "message");
  const denied = once(bad, "close");
  bad.send(JSON.stringify({ type: "location", latitude: 91, longitude: 0 }));
  assert.equal((await denied)[0], 1008);
  const agent = connect(order.id, 2);
  await once(agent, "message");
  await api(`/orders/${order.id}/deliver`, 2, {});
  const closed = once(agent, "close");
  agent.send(JSON.stringify({ type: "location", latitude: 28, longitude: 77 }));
  assert.equal((await closed)[0], 1008);
});
