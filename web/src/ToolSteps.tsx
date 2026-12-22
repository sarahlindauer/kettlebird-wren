import type { ComponentType } from "react";
import type { ToolViewParams } from "@stream-io/stream-agents-react";

// What each of Wren's actions says while it runs, and once it's done.
// These rows stay on the reply, so people can see what Wren actually did.
const LABELS: Record<string, { running: string; done: string; failed: string }> = {
  verify_customer: { running: "Verifying your account", done: "Verified your account", failed: "Couldn't verify the account" },
  lookup_orders: { running: "Looking up your orders", done: "Looked up your orders", failed: "Couldn't find that order" },
  get_subscription: { running: "Checking your subscription", done: "Checked your subscription", failed: "Couldn't check the subscription" },
  update_subscription: { running: "Updating your subscription", done: "Updated your subscription", failed: "Subscription not changed" },
  issue_refund: { running: "Processing your refund", done: "Refund issued", failed: "Refund needs a person" },
  send_replacement: { running: "Sending a replacement", done: "Replacement on its way", failed: "Replacement needs a person" },
  cancel_subscription: { running: "Cancelling your subscription", done: "Subscription cancelled", failed: "Subscription not cancelled" },
  handoff_to_human: { running: "Connecting you with our team", done: "Passed to the Kettlebird team", failed: "Couldn't reach the team" },
};

function ToolStep({ call }: ToolViewParams) {
  const labels = LABELS[call.name];
  // The React SDK reports "completed"; the server docs call the same thing "success".
  const state =
    call.status === "completed" || call.status === "success"
      ? "done"
      : call.status === "failed" || call.status === "cancelled"
        ? "failed"
        : "running";
  const text = labels ? labels[state] : call.title;

  return (
    <div className={`tool-step tool-step--${state}`} role="status">
      <span className="tool-step__icon" aria-hidden>
        {state === "done" ? "✓" : state === "failed" ? "!" : ""}
      </span>
      <span>{text}</span>
    </div>
  );
}

export const TOOL_VIEWS: Record<string, ComponentType<ToolViewParams>> = Object.fromEntries(
  Object.keys(LABELS).map((name) => [name, ToolStep]),
);
