import express from "express";
import type { NextFunction, Request, Response } from "express";
import { createServer } from "node:http";
import WebSocket, { WebSocketServer } from "ws";
import {
  checkPassword,
  hashPassword,
  issueToken,
  verifyToken,
} from "./auth.ts";
import { orderById, userByEmail, userById } from "./db.ts";
import type { DB } from "./db.ts";
import { canRead, email, HttpError, positiveId, text } from "./validation.ts";
import type { Order, Role, User } from "./types.ts";
import type { Payments } from "./stripe.ts";

export function createApp(
  db: DB,
  secret: string,
  payments: Payments,
  options: { demoPayments?: boolean } = {},
) {
  if (secret.length < 32)
    throw new Error("JWT_SECRET must contain at least 32 characters");
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "8kb" }));
  app.use((req, _res, next) => {
    if (
      req.method === "POST" &&
      (!req.body || typeof req.body !== "object" || Array.isArray(req.body))
    ) {
      throw new HttpError(400, "Send a JSON object as the request body");
    }
    next();
  });
  app.get("/health", (_req, res) => {
    res.json({ ok: true });
  });
  const authenticate = (token: string) => {
    const user = userById(db, verifyToken(token, secret));
    if (!user) throw new Error("Unknown user");
    return user;
  };
  function auth(req: Request, res: Response, next: NextFunction) {
    try {
      res.locals.user = authenticate(
        req.headers.authorization?.replace(/^Bearer /, "") ?? "",
      );
      next();
    } catch {
      res.status(401).json({ error: "Session expired. Please log in again." });
    }
  }
  const current = (res: Response) => res.locals.user as User;
  const role = (user: User, expected: Role) => {
    if (user.role !== expected)
      throw new HttpError(403, "This role cannot perform that action");
  };
  function accessible(req: Request, res: Response): Order {
    const order = orderById(db, positiveId(req.params.id));
    if (!order) throw new HttpError(404, "Order not found");
    if (!canRead(current(res), order))
      throw new HttpError(403, "You cannot access this order");
    return order;
  }
  app.post("/auth/signup", (req, res) => {
    const name = text(req.body.name, "Name", 2, 80);
    const address = email(req.body.email);
    const password = text(req.body.password, "Password", 8, 128);
    if (userByEmail(db, address))
      throw new HttpError(409, "An account with that email already exists");
    const result = db
      .prepare(
        "INSERT INTO users(name,email,password,role) VALUES(?,?,?,'CUSTOMER')",
      )
      .run(name, address, hashPassword(password));
    const user = userById(db, Number(result.lastInsertRowid))!;
    res.status(201).json({ user, token: issueToken(user, secret) });
  });
  app.post("/auth/login", (req, res) => {
    const user = userByEmail(db, email(req.body.email));
    const password = text(req.body.password, "Password", 1, 128);
    if (!user || !checkPassword(password, user.password))
      throw new HttpError(401, "Incorrect email or password");
    if (req.body.role !== undefined && req.body.role !== user.role)
      throw new HttpError(
        403,
        "This account belongs to a different role. Choose the matching login section.",
      );
    const safe = userById(db, user.id)!;
    res.json({ user: safe, token: issueToken(safe, secret) });
  });
  app.use(auth);
  app.get("/payment-mode", (_req, res) => {
    res.json({ mode: options.demoPayments ? "demo" : "stripe" });
  });
  app.get("/orders/:id/demo-payment", (req, res) => {
    role(current(res), "CUSTOMER");
    const order = accessible(req, res);
    res.json(
      db
        .prepare(
          "SELECT reference,createdAt FROM demo_payments WHERE orderId=?",
        )
        .get(order.id) ?? null,
    );
  });
  app.post("/orders/:id/demo-payment", (req, res) => {
    role(current(res), "CUSTOMER");
    const order = accessible(req, res);
    if (!options.demoPayments)
      throw new HttpError(403, "Demo payments are disabled");
    if (!["success", "failure"].includes(req.body.outcome))
      throw new HttpError(400, "Choose a valid demo outcome");
    const receipt = db
      .prepare("SELECT reference,createdAt FROM demo_payments WHERE orderId=?")
      .get(order.id);
    if (receipt) {
      res.json(receipt);
      return;
    }
    if (order.status !== "CREATED" || order.paymentIntent)
      throw new HttpError(409, "This order is not eligible for demo checkout");
    if (req.body.outcome === "failure")
      throw new HttpError(409, "Demo payment declined. No money was charged.");
    db.exec("BEGIN");
    try {
      db.prepare(
        "INSERT INTO demo_payments(orderId,reference) VALUES(?,?)",
      ).run(order.id, `DEMO-${order.id}`);
      db.prepare(
        "UPDATE orders SET status='PAID' WHERE id=? AND status='CREATED'",
      ).run(order.id);
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
    broadcastOrder(order.id);
    res.json(
      db
        .prepare(
          "SELECT reference,createdAt FROM demo_payments WHERE orderId=?",
        )
        .get(order.id),
    );
  });
  app.get("/auth/me", (_req, res) => {
    res.json(current(res));
  });
  app.get("/agents", (req, res) => {
    role(current(res), "ADMIN");
    const page = positiveId(req.query.page ?? "1");
    res.json(
      db
        .prepare(
          "SELECT id,name,email,role FROM users WHERE role='AGENT' ORDER BY id LIMIT 50 OFFSET ?",
        )
        .all((page - 1) * 50),
    );
  });
  app.get("/orders", (req, res) => {
    const user = current(res);
    const page = positiveId(req.query.page ?? "1");
    const where =
      user.role === "CUSTOMER"
        ? "WHERE customerId=?"
        : user.role === "AGENT"
          ? "WHERE agentId=?"
          : "";
    const params =
      user.role === "ADMIN" ? [(page - 1) * 50] : [user.id, (page - 1) * 50];
    res.json(
      db
        .prepare(
          `SELECT * FROM orders ${where} ORDER BY id DESC LIMIT 50 OFFSET ?`,
        )
        .all(...params),
    );
  });
  app.post("/orders", (req, res) => {
    role(current(res), "CUSTOMER");
    const item = text(req.body.item, "Item", 2, 100);
    const address = text(req.body.address, "Delivery address", 5, 300);
    // Small fixed-price demo catalogue: clients cannot choose the price.
    const result = db
      .prepare(
        "INSERT INTO orders(customerId,item,address,amount) VALUES(?,?,?,?)",
      )
      .run(current(res).id, item, address, 19900);
    res.status(201).json(orderById(db, Number(result.lastInsertRowid)));
  });
  app.get("/orders/:id", (req, res) => {
    res.json(accessible(req, res));
  });
  app.post("/orders/:id/assign", (req, res) => {
    role(current(res), "ADMIN");
    const order = accessible(req, res);
    const agent = userById(db, positiveId(req.body.agentId));
    if (agent?.role !== "AGENT")
      throw new HttpError(400, "Choose a valid agent");
    if (order.status !== "PAID")
      throw new HttpError(409, "Only paid orders can be assigned");
    db.prepare(
      "UPDATE orders SET agentId=?,status='ASSIGNED' WHERE id=? AND status='PAID'",
    ).run(agent.id, order.id);
    broadcastOrder(order.id);
    res.json(orderById(db, order.id));
  });
  app.post("/orders/:id/deliver", (req, res) => {
    role(current(res), "AGENT");
    const order = accessible(req, res);
    if (order.status !== "ASSIGNED")
      throw new HttpError(409, "Only assigned orders can be delivered");
    db.prepare(
      "UPDATE orders SET status='DELIVERED' WHERE id=? AND status='ASSIGNED'",
    ).run(order.id);
    broadcastOrder(order.id);
    res.json(orderById(db, order.id));
  });
  app.post("/orders/:id/on-the-way", (req, res) => {
    role(current(res), "AGENT");
    const order = accessible(req, res);
    if (order.status !== "ASSIGNED")
      throw new HttpError(409, "Only an assigned delivery can be started");
    db.prepare(
      "UPDATE orders SET onWayAt=COALESCE(onWayAt,CURRENT_TIMESTAMP) WHERE id=?",
    ).run(order.id);
    broadcastOrder(order.id);
    res.json(orderById(db, order.id));
  });
  app.post("/orders/:id/payment", async (req, res) => {
    role(current(res), "CUSTOMER");
    const order = accessible(req, res);
    if (order.status !== "CREATED")
      throw new HttpError(409, "This order no longer needs payment");
    const intent = order.paymentIntent
      ? await payments.retrieve(order.paymentIntent)
      : await payments.create(order.id, order.amount);
    if (
      intent.livemode ||
      intent.amount !== order.amount ||
      intent.currency !== order.currency ||
      intent.metadata.orderId !== String(order.id)
    )
      throw new HttpError(502, "Payment details do not match this order");
    db.prepare("UPDATE orders SET paymentIntent=? WHERE id=?").run(
      intent.id,
      order.id,
    );
    res.json({ clientSecret: intent.client_secret });
  });
  app.post("/orders/:id/verify-payment", async (req, res) => {
    role(current(res), "CUSTOMER");
    const order = accessible(req, res);
    if (!order.paymentIntent) throw new HttpError(409, "Start checkout first");
    const intent = await payments.retrieve(order.paymentIntent);
    if (
      intent.livemode ||
      intent.status !== "succeeded" ||
      intent.amount !== order.amount ||
      intent.currency !== order.currency ||
      intent.metadata.orderId !== String(order.id)
    )
      throw new HttpError(409, "Payment has not been confirmed");
    db.prepare(
      "UPDATE orders SET status='PAID' WHERE id=? AND status='CREATED'",
    ).run(order.id);
    broadcastOrder(order.id);
    res.json(orderById(db, order.id));
  });
  app.use((_req, res) => {
    res.status(404).json({ error: "Endpoint not found" });
  });
  app.use(
    (error: unknown, _req: Request, res: Response, _next: NextFunction) => {
      const status =
        error instanceof HttpError
          ? error.status
          : error instanceof SyntaxError
            ? 400
            : 503;
      res.status(status).json({
        error:
          error instanceof HttpError
            ? error.message
            : status === 400
              ? "Malformed JSON request"
              : "Service unavailable. Check server configuration and retry.",
      });
    },
  );
  const server = createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1024 });
  const sessions = new Map<
    WebSocket,
    { user: User; orderId: number; expires: ReturnType<typeof setTimeout> }
  >();
  function broadcastOrder(id: number) {
    const order = orderById(db, id);
    for (const [socket, session] of sessions) {
      if (session.orderId === id && socket.readyState === WebSocket.OPEN)
        socket.send(JSON.stringify({ type: "order", order }));
    }
  }
  server.on("upgrade", (req, socket, head) => {
    try {
      if (new URL(req.url ?? "", "http://localhost").pathname !== "/tracking")
        throw new Error("Invalid path");
      wss.handleUpgrade(req, socket, head, (ws) => wss.emit("connection", ws));
    } catch {
      socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
    }
  });
  wss.on("connection", (socket) => {
    // Authenticate in the first frame, keeping JWTs out of URLs and proxy logs.
    const deadline = setTimeout(
      () => socket.close(1008, "Authentication required"),
      5000,
    );
    socket.on("message", (raw) => {
      try {
        const message = JSON.parse(raw.toString()) as Record<string, unknown>;
        let session = sessions.get(socket);
        if (!session) {
          if (message.type !== "auth" || typeof message.token !== "string")
            throw new Error("Authenticate first");
          const user = authenticate(message.token);
          const orderId = positiveId(message.orderId);
          const order = orderById(db, orderId);
          if (!order || !canRead(user, order))
            throw new Error("Order forbidden");
          clearTimeout(deadline);
          const payload = JSON.parse(
            Buffer.from(message.token.split(".")[1], "base64url").toString(),
          ) as { exp: number };
          const expires = setTimeout(
            () => socket.close(4001, "Session expired"),
            Math.max(1, payload.exp * 1000 - Date.now()),
          );
          session = { user, orderId, expires };
          sessions.set(socket, session);
          socket.send(JSON.stringify({ type: "order", order }));
          return;
        }
        const order = orderById(db, session.orderId);
        if (
          !order ||
          session.user.role !== "AGENT" ||
          order.agentId !== session.user.id ||
          order.status !== "ASSIGNED" ||
          message.type !== "location"
        )
          throw new Error("Location sharing forbidden");
        const { latitude, longitude } = message;
        if (
          typeof latitude !== "number" ||
          !Number.isFinite(latitude) ||
          Math.abs(latitude) > 90 ||
          typeof longitude !== "number" ||
          !Number.isFinite(longitude) ||
          Math.abs(longitude) > 180
        )
          throw new Error("Invalid coordinates");
        if (order.locationAt && Date.now() - order.locationAt < 2500) return;
        db.prepare(
          "UPDATE orders SET latitude=?,longitude=?,locationAt=? WHERE id=?",
        ).run(latitude, longitude, Date.now(), order.id);
        broadcastOrder(order.id);
      } catch {
        socket.close(1008, "Invalid or unauthorized tracking message");
      }
    });
    socket.on("error", () => socket.close());
    socket.on("close", () => {
      clearTimeout(deadline);
      const session = sessions.get(socket);
      if (session) clearTimeout(session.expires);
      sessions.delete(socket);
    });
  });
  return {
    app,
    server,
    wss,
    closeSockets: () => {
      for (const ws of wss.clients) ws.terminate();
    },
  };
}
