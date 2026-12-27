"use client";
import Link from "next/link";
import { useState } from "react";

const parts = [
  ["Catering", 450000, "#D4AF77"], ["Decoration", 350000, "#E8D3AC"], ["Photography", 250000, "#B79BE8"],
  ["Music and DJ", 200000, "#8F6FD0"], ["Makeup", 100000, "#F5F1FA"], ["Cake", 75000, "#E39AB8"],
] as const;
const fmt = (n: number) => "₦" + n.toLocaleString("en-NG");

export default function BudgetHero() {
  const [budget, setBudget] = useState(2_000_000);
  const [on, setOn] = useState<string[]>(parts.map((p) => p[0]));
  const spent = parts.reduce((a, p) => a + (on.includes(p[0]) ? p[1] : 0), 0);
  const scale = Math.max(budget, spent);
  const left = budget - spent;
  return (
    <div className="rounded-lg bg-plum-dark p-6 text-white sm:p-8">
      <label className="flex items-baseline justify-between gap-4 text-sm">
        Your event budget <output className="font-serif text-3xl">{fmt(budget)}</output>
      </label>
      <input aria-label="Event budget" type="range" min={500000} max={5000000} step={50000} value={budget}
        onChange={(e) => setBudget(+e.target.value)} className="mt-3 w-full accent-gold" />
      <div className="mt-5 flex h-14 overflow-hidden rounded bg-white/10" aria-hidden>
        {parts.map(([name, amount, colour]) => (
          <div key={name} className="transition-[width] duration-300" style={{ width: on.includes(name) ? `${(amount / scale) * 100}%` : 0, background: colour }} />
        ))}
      </div>
      <ul className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
        {parts.map(([name, amount, colour]) => (
          <li key={name}>
            <label className="flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={on.includes(name)} className="accent-gold"
                onChange={() => setOn(on.includes(name) ? on.filter((x) => x !== name) : [...on, name])} />
              <span className="size-3 rounded-sm" style={{ background: colour }} />
              <span className="flex-1">{name}</span><span className="tabular-nums">{fmt(amount)}</span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/20 pt-4" aria-live="polite">
        <span className={left < 0 ? "font-semibold text-red-300" : ""}>{left < 0 ? `${fmt(-left)} over budget` : `${fmt(left)} left to spend`}</span>
        <Link href="/register" className="rounded-md bg-gold px-4 py-2 text-sm font-semibold text-ink">Plan my event</Link>
      </p>
      <p className="mt-3 text-xs text-white/70">Example allocation. Real vendor prices vary.</p>
    </div>
  );
}
