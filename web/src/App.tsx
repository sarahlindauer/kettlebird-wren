import { useState } from "react";
import { AgentSessionView, MessageList, useAgentSessionState } from "@stream-io/stream-agents-react";
import { VoiceView } from "@stream-io/stream-agents-react/voice";
import { VoiceState } from "@stream-io/stream-agents/video";

import { api, type SignedIn } from "./session";
import { TOOL_VIEWS } from "./ToolSteps";

// Declared outside render, as Stream's docs ask, so the chat view keeps the same slots.
const COMPONENT_FACTORY = { ToolViews: TOOL_VIEWS };

const COFFEES = [
  { name: "Morning Wren", roast: "Light", notes: "Citrus, honey, black tea", color: "#E9B872" },
  { name: "Hollow Creek", roast: "Medium", notes: "Milk chocolate, almond, red apple", color: "#B5733E" },
  { name: "Ember Ridge", roast: "Medium-dark", notes: "Dark chocolate, caramel, toasted nut", color: "#6B3A22" },
  { name: "Night Owl Decaf", roast: "Medium", notes: "Cocoa, brown sugar", color: "#3E3A5C" },
];

const PLANS = [
  { name: "Single bag", price: "$18", detail: "One 12 oz bag of the coffee you pick" },
  { name: "Double bag", price: "$32", detail: "Two bags, same or different coffees" },
  { name: "Roaster's Choice", price: "$20", detail: "A rotating single origin we pick" },
];

const SUGGESTIONS = [
  "My last bag arrived damaged",
  "Can I skip my next delivery?",
  "What grind should I use for a French press?",
];

// Memory on: Wren remembers what it learns about the signed-in customer, across conversations.
const SESSION_OPTIONS = {
  startsImmediately: false,
  closeOnDispose: false, // keeps the conversation if the panel is closed and reopened
  session: { memory: { enabled: true } },
} as const;

function WrenChat({ onClose }: { onClose: () => void }) {
  const state = useAgentSessionState(api.agent("wren"), SESSION_OPTIONS);
  // A call carries on the same conversation: what's said shows in the transcript below,
  // and hanging up takes Wren back to writing.
  const [inCall, setInCall] = useState(false);

  return (
    <section className="chat-panel" aria-label="Chat with Wren">
      <header className="chat-header">
        <div className="chat-avatar" aria-hidden>
          <BirdMark />
        </div>
        <div>
          <div className="chat-title">Wren</div>
          <div className="chat-subtitle">Kettlebird support · usually replies in seconds</div>
        </div>
        <button
          type="button"
          className={`chat-call${inCall ? " chat-call--active" : ""}`}
          onClick={() => setInCall((on) => !on)}
          disabled={!state}
          aria-label={inCall ? "Back to chat" : "Call Wren"}
        >
          {inCall ? "Chat" : <><PhoneIcon /> Call</>}
        </button>
        <button type="button" className="chat-new" onClick={() => state?.reset()} disabled={!state || inCall}>
          New chat
        </button>
        <button type="button" className="chat-close" onClick={onClose} aria-label="Close chat">
          ×
        </button>
      </header>
      <div className="chat-body">
        {state && inCall ? (
          <div className="call">
            <VoiceView
              voice={VoiceState.forSession(state)}
              autoStart
              onHangUp={() => setInCall(false)}
              className="call-voice"
            />
            {/* No composer during a call, as Stream's docs say: the transcript only. */}
            <div className="str-agents call-transcript">
              <MessageList state={state} componentFactory={COMPONENT_FACTORY} />
            </div>
          </div>
        ) : state ? (
          <AgentSessionView
            state={state}
            suggestions={SUGGESTIONS}
            componentFactory={COMPONENT_FACTORY}
            className="wren-chat"
          />
        ) : (
          <p className="chat-loading">Waking Wren up…</p>
        )}
      </div>
    </section>
  );
}

function PhoneIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1z" />
    </svg>
  );
}

function BirdMark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M4 15c3 0 5-2 6-5 1.2-3.4 3.6-5 6.5-5 1.6 0 2.9.6 3.5 1.5l-2.2.8c.1.4.2.8.2 1.2 0 4.7-3.8 8.5-8.5 8.5H4z"
        fill="currentColor"
      />
      <circle cx="16.4" cy="7.4" r=".9" fill="#FBF6EE" />
      <path d="M8 16.5 6.5 20M11 16.5 10 20" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function AccountSwitcher({ user }: { user: SignedIn }) {
  // Demo only: picks which test customer is signed in, by reloading with ?as=...
  return (
    <label className="nav-account">
      <span className="nav-account__label">Signed in as</span>
      <select
        value={user.key}
        onChange={(e) => {
          const url = new URL(window.location.href);
          url.searchParams.set("as", e.target.value);
          window.location.href = url.toString();
        }}
      >
        {user.choices.map((c) => (
          <option key={c.key} value={c.key}>
            {c.name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function App({ user }: { user: SignedIn }) {
  const [chatOpen, setChatOpen] = useState(true);

  return (
    <div className="page">
      <nav className="nav">
        <div className="brand">
          <BirdMark size={26} />
          <span>Kettlebird Coffee</span>
        </div>
        <div className="nav-links">
          <a href="#coffees">Coffees</a>
          <a href="#plans">Plans</a>
          <a href="#help" onClick={(e) => { e.preventDefault(); setChatOpen(true); }}>
            Help
          </a>
          <AccountSwitcher user={user} />
        </div>
      </nav>

      <header className="hero">
        <div className="hero-copy">
          <p className="eyebrow">Roasted to order · Free US shipping</p>
          <h1>Fresh coffee, on your schedule.</h1>
          <p className="lede">
            We roast your beans the week they ship and send them every 2 or 4 weeks. Skip, pause or swap anytime.
          </p>
          <div className="hero-actions">
            <a className="btn btn-primary" href="#plans">Start a subscription</a>
            <a className="btn btn-ghost" href="#coffees">Meet the coffees</a>
          </div>
        </div>
        <div className="hero-art" aria-hidden>
          <div className="bag">
            <div className="bag-top" />
            <div className="bag-label">
              <BirdMark size={40} />
              <div className="bag-name">Hollow Creek</div>
              <div className="bag-roast">Medium roast · 12 oz</div>
            </div>
          </div>
        </div>
      </header>

      <section id="coffees" className="section">
        <h2>The lineup</h2>
        <div className="coffee-grid">
          {COFFEES.map((c) => (
            <article key={c.name} className="coffee-card">
              <div className="swatch" style={{ background: c.color }} />
              <h3>{c.name}</h3>
              <p className="roast">{c.roast} roast</p>
              <p className="notes">{c.notes}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="plans" className="section">
        <h2>Pick a plan</h2>
        <div className="plan-grid">
          {PLANS.map((p) => (
            <article key={p.name} className="plan-card">
              <h3>{p.name}</h3>
              <p className="price">
                {p.price}
                <span> / delivery</span>
              </p>
              <p className="notes">{p.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <footer className="footer">
        Kettlebird Coffee is a fictional company made for a Stream Agents demo.
      </footer>

      {chatOpen ? (
        <WrenChat onClose={() => setChatOpen(false)} />
      ) : (
        <button type="button" className="chat-launcher" onClick={() => setChatOpen(true)}>
          <BirdMark />
          <span>Chat with Wren</span>
        </button>
      )}
    </div>
  );
}
