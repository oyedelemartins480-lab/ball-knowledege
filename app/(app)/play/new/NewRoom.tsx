"use client";
import { useState } from "react";
import { Go } from "@/components/Client";
export function NewRoom({ topics }: { topics: { id: string; name: string }[] }) {
  const [topic, setTopic] = useState("mixed"), [max, setMax] = useState(100);
  return <div className="stack">
    <fieldset className="choices"><legend className="label">What are the questions about?</legend>{topics.map((t) => <label key={t.id}><input type="radio" name="topic" checked={topic === t.id} onChange={() => setTopic(t.id)} />{t.name}</label>)}</fieldset>
    <fieldset className="choices across"><legend className="label">Most players</legend>{[2, 10, 30, 100].map((n) => <label key={n}><input type="radio" name="max" checked={max === n} onChange={() => setMax(n)} />{n}</label>)}</fieldset>
    <Go act={{ do: "create", topic, max }} to="/r/CODE" className="btn full" busyText="Opening the room…">Open the room</Go></div>;
}
