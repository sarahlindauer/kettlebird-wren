import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { signIn } from "./session";
import "@stream-io/stream-agents-react/styles.css";
import "./styles.css";

const root = createRoot(document.getElementById("root")!);

signIn()
  .then((user) =>
    root.render(
      <StrictMode>
        <App user={user} />
      </StrictMode>,
    ),
  )
  .catch((error: unknown) => {
    root.render(
      <p role="alert" style={{ padding: 32 }}>
        Couldn't reach Kettlebird's sign-in. Is the worker running (npm run worker)? {String(error)}
      </p>,
    );
  });
