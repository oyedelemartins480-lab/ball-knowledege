"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { send } from "./Bits";
export function ConfirmButton({ token, kind, label }: { token: string; kind: "confirm" | "login"; label: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  return <>
    <button className="btn full" aria-busy={busy} onClick={async () => {
      if (busy) return;
      setBusy(true); setError("");
      const r = await send("/api/confirm", { token, kind });
      if (r.ok) return router.replace(kind === "login" ? "/home" : "/welcome");
      setBusy(false);
      if (r.status === 410) router.replace("/find?why=expired"); else setError(r.data.error ?? "Something broke on our side. Tap again.");
    }}>{busy ? "One second…" : label}</button>
    {error && <p role="alert" style={{ fontWeight: 700 }}>{error}</p>}
  </>;
}
