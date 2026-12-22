// Kettlebird Coffee's "systems" for Wren: customers, orders, subscriptions, refunds and handoffs.
// The data lives in mock-data/*.json and is loaded fresh each time the worker starts,
// so every demo run begins from the same state. Everything Wren does is written to
// runtime/activity.jsonl, which is what a support rep would see.
//
// Run it with: npm run worker

import { StreamAgents } from "@stream-io/stream-agents";
import { z } from "zod";
import { readFileSync, mkdirSync, appendFileSync } from "node:fs";
import { createServer } from "node:http";

const root = new URL("..", import.meta.url);
const load = (file: string) => JSON.parse(readFileSync(new URL(file, root), "utf8"));

type Subscription = {
  status: "active" | "paused" | "cancelled";
  plan: string;
  coffee: string;
  frequency_weeks: number;
  price: number;
  next_delivery: string | null;
  paused_until?: string;
};
type Customer = {
  customer_id: string;
  name: string;
  email: string;
  zip: string;
  subscription: Subscription;
  issues_last_90_days: number;
};
type Order = {
  order_id: string;
  customer_id: string;
  total: number;
  status: string;
  refunded?: number;
  [key: string]: unknown;
};

const customers: Customer[] = load("mock-data/customers.json").customers;
const orders: Order[] = load("mock-data/orders.json").orders;

const COFFEES = ["Morning Wren", "Hollow Creek", "Ember Ridge", "Night Owl Decaf", "Roaster's Choice"];
const REFUND_LIMIT = 25;
const REPEAT_ISSUE_LIMIT = 2;

mkdirSync(new URL("runtime/", root), { recursive: true });
let ticketCounter = 4100;
function record(event: string, details: Record<string, unknown>) {
  const line = { at: new Date().toISOString(), event, ...details };
  appendFileSync(new URL("runtime/activity.jsonl", root), JSON.stringify(line) + "\n");
  console.log(`[${event}]`, JSON.stringify(details));
}

// Errors meant for the model to pass on to the customer.
class ToolError extends Error {}

function verified(email: string, zip: string): Customer {
  const customer = customers.find(
    (c) => c.email.toLowerCase() === email.trim().toLowerCase() && c.zip === zip.trim(),
  );
  if (!customer) {
    throw new ToolError("No account matches that email and ZIP code. Ask the customer to double-check both.");
  }
  return customer;
}

function addDays(date: string, days: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
function addMonths(date: string, months: number) {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

const identity = {
  email: z.string().describe("the email on the customer's account"),
  zip: z.string().describe("the ZIP code on the customer's account"),
};

const client = new StreamAgents();
client.tools.setOnError((error, call) =>
  error instanceof ToolError ? error.message : `${call.name} failed. Offer to hand off to a person.`,
);

client.tools.register({
  name: "verify_customer",
  description: "Check the customer's identity with their account email and ZIP code. Required before any account details or changes.",
  displayTitle: "Verifying your account",
  parameters: z.object(identity),
  run: async ({ email, zip }) => {
    const c = verified(email, zip);
    record("verified", { customer: c.customer_id });
    return { verified: true, customer_id: c.customer_id, first_name: c.name.split(" ")[0] };
  },
});

client.tools.register({
  name: "lookup_orders",
  description: "List a verified customer's recent orders with items, status and tracking, newest first. Pass order_id to get just one order.",
  displayTitle: "Looking up your orders",
  parameters: z.object({ ...identity, order_id: z.string().optional() }),
  run: async ({ email, zip, order_id }) => {
    const c = verified(email, zip);
    let mine = orders
      .filter((o) => o.customer_id === c.customer_id)
      .sort((a, b) => String(b.date_shipped).localeCompare(String(a.date_shipped)));
    if (order_id) {
      mine = mine.filter((o) => o.order_id.toUpperCase() === order_id.trim().toUpperCase());
      if (mine.length === 0) throw new ToolError(`No order ${order_id} on this account.`);
    }
    // The "notes" field is for the demo script, not for the agent.
    return mine.map(({ notes, ...o }) => o);
  },
});

client.tools.register({
  name: "get_subscription",
  description: "Get a verified customer's subscription: plan, coffee, frequency, price, status and next delivery date, plus how many problem orders they've had in the last 90 days.",
  displayTitle: "Checking your subscription",
  parameters: z.object(identity),
  run: async ({ email, zip }) => {
    const c = verified(email, zip);
    return { ...c.subscription, problem_orders_last_90_days: c.issues_last_90_days };
  },
});

client.tools.register({
  name: "update_subscription",
  description: "Change a verified customer's subscription: skip_next, pause (months 1-3), change_frequency (frequency_weeks 2 or 4) or change_coffee (coffee). Only call after the customer has confirmed the change.",
  displayTitle: "Updating your subscription",
  parameters: z.object({
    ...identity,
    action: z.enum(["skip_next", "pause", "change_frequency", "change_coffee"]),
    months: z.number().int().optional().describe("for pause: 1, 2 or 3"),
    frequency_weeks: z.number().int().optional().describe("for change_frequency: 2 or 4"),
    coffee: z.string().optional().describe("for change_coffee: the coffee's name"),
  }),
  run: async ({ email, zip, action, months, frequency_weeks, coffee }) => {
    const c = verified(email, zip);
    const s = c.subscription;
    if (s.status === "cancelled") throw new ToolError("This subscription is cancelled. It needs restarting first.");
    const before = { ...s };

    if (action === "skip_next") {
      if (!s.next_delivery) throw new ToolError("There's no upcoming delivery to skip.");
      s.next_delivery = addDays(s.next_delivery, s.frequency_weeks * 7);
    } else if (action === "pause") {
      if (!months || months < 1 || months > 3) throw new ToolError("A pause can be 1, 2 or 3 months.");
      const from = s.next_delivery ?? new Date().toISOString().slice(0, 10);
      s.status = "paused";
      s.paused_until = addMonths(from, months);
      s.next_delivery = s.paused_until;
    } else if (action === "change_frequency") {
      if (frequency_weeks !== 2 && frequency_weeks !== 4) throw new ToolError("Deliveries can be every 2 or every 4 weeks.");
      s.frequency_weeks = frequency_weeks;
    } else if (action === "change_coffee") {
      const match = COFFEES.find((name) => name.toLowerCase() === (coffee ?? "").trim().toLowerCase());
      if (!match) throw new ToolError(`We don't have that coffee. Options: ${COFFEES.join(", ")}.`);
      s.coffee = match;
    }

    record("subscription_updated", { customer: c.customer_id, action, before, after: { ...s } });
    return { done: true, action, subscription: s };
  },
});

client.tools.register({
  name: "issue_refund",
  description: `Refund a verified customer's order for a damaged, wrong, missing or disliked order. Up to $${REFUND_LIMIT}; anything more, or a customer with ${REPEAT_ISSUE_LIMIT}+ problem orders in 90 days, must go to a person.`,
  displayTitle: "Processing your refund",
  parameters: z.object({
    ...identity,
    order_id: z.string(),
    amount: z.number().positive(),
    reason: z.enum(["damaged", "wrong_item", "missing", "didnt_like"]),
  }),
  run: async ({ email, zip, order_id, amount, reason }) => {
    const c = verified(email, zip);
    const order = orders.find((o) => o.order_id.toUpperCase() === order_id.trim().toUpperCase() && o.customer_id === c.customer_id);
    if (!order) throw new ToolError(`No order ${order_id} on this account.`);
    if (order.refunded) throw new ToolError(`Order ${order.order_id} was already refunded $${order.refunded}.`);
    if (c.issues_last_90_days >= REPEAT_ISSUE_LIMIT) {
      throw new ToolError("This customer has had repeat problems recently, so a person needs to handle it. Hand off.");
    }
    if (amount > REFUND_LIMIT) throw new ToolError(`Refunds over $${REFUND_LIMIT} need a person. Hand off.`);
    if (amount > order.total) throw new ToolError(`The order total was $${order.total}. A refund can't be more than that.`);

    order.refunded = amount;
    c.issues_last_90_days += 1;
    record("refund_issued", { customer: c.customer_id, order: order.order_id, amount, reason });
    return { done: true, order_id: order.order_id, amount, arrives: "3-5 business days, to the original payment method" };
  },
});

client.tools.register({
  name: "send_replacement",
  description: "Send a free replacement for a verified customer's damaged, wrong or missing order. Not for customers with 2+ problem orders in 90 days; hand those off.",
  displayTitle: "Sending a replacement",
  parameters: z.object({ ...identity, order_id: z.string() }),
  run: async ({ email, zip, order_id }) => {
    const c = verified(email, zip);
    const order = orders.find((o) => o.order_id.toUpperCase() === order_id.trim().toUpperCase() && o.customer_id === c.customer_id);
    if (!order) throw new ToolError(`No order ${order_id} on this account.`);
    if (c.issues_last_90_days >= REPEAT_ISSUE_LIMIT) {
      throw new ToolError("This customer has had repeat problems recently, so a person needs to handle it. Hand off.");
    }
    c.issues_last_90_days += 1;
    const replacement = `KB-R${order.order_id.slice(3)}`;
    record("replacement_sent", { customer: c.customer_id, order: order.order_id, replacement });
    return { done: true, replacement_order: replacement, ships: "within 2 business days" };
  },
});

client.tools.register({
  name: "cancel_subscription",
  description: "Cancel a verified customer's subscription. Only after you have made exactly one save offer and the customer still wants to cancel.",
  displayTitle: "Cancelling your subscription",
  parameters: z.object({
    ...identity,
    save_offer_made: z.boolean().describe("true once you've made one save offer and the customer declined it"),
    reason: z.string().describe("the customer's reason, in a few words"),
  }),
  run: async ({ email, zip, save_offer_made, reason }) => {
    const c = verified(email, zip);
    if (!save_offer_made) throw new ToolError("Make one save offer first (see the cancellations skill), then cancel if they still want to.");
    if (c.subscription.status === "cancelled") throw new ToolError("This subscription is already cancelled.");
    c.subscription.status = "cancelled";
    c.subscription.next_delivery = null;
    record("subscription_cancelled", { customer: c.customer_id, reason });
    return { done: true, status: "cancelled", can_restart: "anytime, from their account" };
  },
});

client.tools.register({
  name: "handoff_to_human",
  description: "Pass the conversation to a human support rep with a short summary. Returns a ticket number to give the customer.",
  displayTitle: "Connecting you with our team",
  parameters: z.object({
    email: z.string().optional().describe("the customer's email, if known"),
    summary: z.string().describe("2-3 lines for the rep: who, what they want, what was already tried"),
    reason: z.enum(["asked_for_person", "refund_over_limit", "repeat_problem", "legal", "frustrated", "not_covered", "other"]),
  }),
  run: async ({ email, summary, reason }) => {
    const ticket = `KB-T${++ticketCounter}`;
    record("handoff", { ticket, email: email ?? null, reason, summary });
    return { ticket, message: "A person from the Kettlebird team will pick this up, usually within a few hours." };
  },
});

// Sign-in for the Kettlebird web page. A real site would mint a token only after its own login;
// this demo lets the page pick which test customer is "signed in" (?as=maya), so Wren's memory
// belongs to that customer. The secret never leaves here.
const SIGN_INS: Record<string, { id: string; name: string }> = {
  guest: { id: "kettlebird-guest", name: "Guest" },
  ...Object.fromEntries(
    customers.map((c) => [c.name.split(" ")[0].toLowerCase(), { id: `kettlebird-${c.customer_id.toLowerCase()}`, name: c.name }]),
  ),
};
createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  const who = SIGN_INS[url.searchParams.get("as") ?? "maya"] ?? SIGN_INS.maya;
  if (url.pathname === "/api/agent-token") {
    try {
      const token = await client.createUserToken(who.id, { validitySeconds: 3600 });
      res.writeHead(200, { "content-type": "text/plain" }).end(token);
    } catch {
      res.writeHead(500).end("Couldn't create a token");
    }
    return;
  }
  if (url.pathname === "/api/user") {
    const choices = Object.entries(SIGN_INS).map(([key, v]) => ({ key, name: v.name }));
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ ...who, choices }));
    return;
  }
  res.writeHead(404).end();
}).listen(3001, "127.0.0.1", () => console.log("Sign-in route ready on http://localhost:3001"));

console.log("Kettlebird tools are running. Leave this open while you test Wren. Ctrl+C to stop.");
await client.runDispatch();
