import test from "node:test";
import assert from "node:assert/strict";
import {
  hashPassword,
  checkPassword,
  issueToken,
  verifyToken,
} from "../src/auth.ts";
import { openDatabase, userById, orderById } from "../src/db.ts";
import { canRead, positiveId, email } from "../src/validation.ts";
import {
  shouldSend,
  distanceMetres,
} from "../../mobile/src/tracking/distance.ts";
import type { User, Order } from "../src/types.ts";
const secret = "test-secret-abcdefghijklmnopqrstuvwxyz123456";
const customer: User = {
  id: 1,
  name: "Test",
  email: "test@example.com",
  role: "CUSTOMER",
};
test("salted passwords verify and reject wrong passwords", () => {
  const digest = hashPassword("test-password");
  assert.equal(checkPassword("test-password", digest), true);
  assert.equal(checkPassword("wrong-password", digest), false);
  assert.notEqual(digest, hashPassword("test-password"));
});
test("JWT validates signature, expiry and subject", () => {
  assert.equal(verifyToken(issueToken(customer, secret), secret), 1);
  assert.throws(() => verifyToken(issueToken(customer, secret, -1), secret));
  assert.throws(() =>
    verifyToken(issueToken(customer, secret), "wrong-secret"),
  );
  assert.throws(() => verifyToken("bad.token", secret));
});
test("ownership and role checks do not grant access to other customers or agents", () => {
  const order = { customerId: 1, agentId: 2 } as Order;
  assert.equal(canRead(customer, order), true);
  assert.equal(canRead({ ...customer, id: 9 }, order), false);
  assert.equal(canRead({ ...customer, role: "AGENT", id: 2 }, order), true);
  assert.equal(canRead({ ...customer, role: "AGENT", id: 3 }, order), false);
});
test("IDs and emails reject malformed input", () => {
  for (const value of ["1x", "-1", "1.5", "0", "9007199254740993"])
    assert.throws(() => positiveId(value));
  assert.equal(positiveId("12"), 12);
  assert.equal(email(" Test@Example.com "), "test@example.com");
  assert.throws(() => email("bad"));
});
test("SQLite persists orders, enforces foreign keys and valid statuses", () => {
  const db = openDatabase(":memory:");
  try {
    db.prepare(
      "INSERT INTO users(name,email,password,role) VALUES(?,?,?,?)",
    ).run("Test", "test@example.com", hashPassword("password"), "CUSTOMER");
    assert.equal(userById(db, 1)?.role, "CUSTOMER");
    db.prepare(
      "INSERT INTO orders(customerId,item,address,amount) VALUES(?,?,?,?)",
    ).run(1, "Books", "Campus road", 19900);
    assert.equal(orderById(db, 1)?.status, "CREATED");
    assert.throws(() =>
      db.prepare("UPDATE orders SET status='INVALID' WHERE id=1").run(),
    );
    assert.throws(() =>
      db
        .prepare(
          "INSERT INTO orders(customerId,item,address,amount) VALUES(?,?,?,?)",
        )
        .run(999, "Books", "Road", 19900),
    );
  } finally {
    db.close();
  }
});
test("location threshold keeps first point, suppresses jitter and accepts actual movement", () => {
  const origin = { latitude: 28.6, longitude: 77.2 };
  assert.equal(shouldSend(null, origin), true);
  assert.equal(shouldSend(origin, origin), false);
  assert.equal(
    shouldSend(origin, { latitude: 28.600001, longitude: 77.2 }),
    false,
  );
  assert.equal(shouldSend(origin, { latitude: 28.601, longitude: 77.2 }), true);
  assert.ok(
    distanceMetres(origin, { latitude: 28.601, longitude: 77.2 }) > 100,
  );
});
