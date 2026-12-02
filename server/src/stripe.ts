export interface Intent {
  id: string;
  client_secret: string;
  status: string;
  amount: number;
  currency: string;
  livemode: boolean;
  metadata: { orderId?: string };
}
export interface Payments {
  create(orderId: number, amount: number): Promise<Intent>;
  retrieve(id: string): Promise<Intent>;
}
export function stripePayments(key: string): Payments {
  async function request(
    path: string,
    body?: URLSearchParams,
  ): Promise<Intent> {
    if (!key.startsWith("sk_test_"))
      throw new Error("Stripe TEST key is not configured");
    const response = await fetch(
      `https://api.stripe.com/v1/payment_intents${path}`,
      {
        method: body ? "POST" : "GET",
        signal: AbortSignal.timeout(15000),
        headers: {
          Authorization: `Bearer ${key}`,
          ...(body
            ? {
                "Content-Type": "application/x-www-form-urlencoded",
                "Idempotency-Key": `shramii-order-${body.get("metadata[orderId]")}`,
              }
            : {}),
        },
        body,
      },
    );
    if (!response.ok)
      throw new Error(
        "Stripe request failed; check test configuration and retry",
      );
    return (await response.json()) as Intent;
  }
  return {
    create: (orderId, amount) =>
      request(
        "",
        new URLSearchParams({
          amount: String(amount),
          currency: "inr",
          "payment_method_types[]": "card",
          "metadata[orderId]": String(orderId),
        }),
      ),
    retrieve: (id) => request(`/${encodeURIComponent(id)}`),
  };
}
