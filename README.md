# Kettlebird Coffee: an AI support agent built with Stream Agents

Wren is a customer support agent for Kettlebird Coffee, a made-up coffee subscription company. It was built by a content marketer who doesn't write code, using [Stream Agents](https://getstream.io) and Claude Code.

Wren can:

- Answer questions from Kettlebird's help center
- Look up orders and tracking
- Skip, pause or change a subscription
- Refund a damaged or wrong order, up to $25
- Offer one alternative before cancelling, then respect the answer
- Hand off to a person with a short summary
- Do all of this in chat or on a voice call, in any language, and remember returning customers

> Kettlebird Coffee and all of its customers are fictional. Every name, email and order in `mock-data/` is made up.

## What's in this repo

| Folder or file | What it is |
|---|---|
| `AGENT_SPEC.md` | The plain-English description of how Wren should behave. This is where the build started. |
| `agents/wren/` | The agent: instructions, guardrail, skills, help center articles and test conversations |
| `tools/worker.ts` | Kettlebird's "systems": the actions Wren can take, like verifying a customer or issuing a refund |
| `web/` | The Kettlebird website with Wren's chat window |
| `knowledge/` | The original help center articles |
| `mock-data/` | Test customers and orders |

## Run it yourself

You need [Node.js](https://nodejs.org) and a Stream account.

1. Install Stream's command-line tool and sign in:

   ```bash
   npm install -g @stream-io/cli
   getstream init
   ```

2. Copy `.env.example` to `.env` and fill in your app's API key and secret from the [Stream dashboard](https://dashboard.getstream.io).

3. Install the project and send Wren to Stream:

   ```bash
   npm install
   getstream agents sync wren
   ```

4. Start Kettlebird's actions and the website, each in its own terminal window:

   ```bash
   npm run worker
   ```

   ```bash
   npm run web
   ```

5. Open http://localhost:5173 and chat with Wren. You're signed in as the test customer Maya Chen; switch customers with the menu at the top of the page. Try telling Wren your last bag arrived torn.

To run Wren's test conversations, use `getstream agents simulate wren`.
