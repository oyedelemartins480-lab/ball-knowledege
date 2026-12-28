"use client";
import { useEffect } from "react";
export function Retry() {
  useEffect(() => { const back = () => location.reload(); addEventListener("online", back); return () => removeEventListener("online", back); }, []);
  return <button className="btn" onClick={() => location.reload()}>Try now</button>;
}
