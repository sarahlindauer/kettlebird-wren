import { StreamAgents } from "@stream-io/stream-agents";

// One client for the whole page. It only ever holds the public API key;
// the token comes from our own sign-in route (tools/worker.ts).
export const api = new StreamAgents({
  apiKey: import.meta.env.VITE_STREAM_API_KEY,
  apiSecret: "",
});

export type SignedIn = {
  key: string;
  id: string;
  name: string;
  choices: { key: string; name: string }[];
};

// Which test customer is "signed in": ?as=maya (the default), ?as=jordan, ?as=guest...
export const signedInAs = new URLSearchParams(window.location.search).get("as") ?? "maya";

export async function signIn(): Promise<SignedIn> {
  const user = await fetch(`/api/user?as=${encodeURIComponent(signedInAs)}`).then((r) => {
    if (!r.ok) throw new Error(`user: ${r.status}`);
    return r.json() as Promise<Omit<SignedIn, "key">>;
  });
  await api.setUser(user.id, async () => {
    const res = await fetch(`/api/agent-token?as=${encodeURIComponent(signedInAs)}`);
    if (!res.ok) throw new Error(`token: ${res.status}`);
    return res.text();
  });
  return { ...user, key: signedInAs };
}
