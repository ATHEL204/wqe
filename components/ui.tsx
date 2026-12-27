import Link from "next/link";
import { average, naira } from "@/lib/format";
import { updateStatus } from "@/lib/actions";

const tones = ["#6140A5", "#3D2570", "#8A3B6B", "#2F5A63", "#7A4A2B", "#2E3A78"];
export const tone = (s: string) => tones[[...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) % tones.length];
export const Cover = ({ name, className = "h-40" }: { name: string; className?: string }) => (
  <div aria-hidden className={`weave rounded-md ${className}`} style={{ "--weave": tone(name) } as React.CSSProperties} />
);

export type CardVendor = {
  id: string; businessName: string; city: string; category: { name: string };
  services: { price: number; bookings: { review: { rating: number } | null }[] }[];
};
export const ratings = (v: { services: { bookings: { review: { rating: number } | null }[] }[] }) =>
  v.services.flatMap((s) => s.bookings.flatMap((b) => (b.review ? [b.review.rating] : [])));
export const fromPrice = (v: { services: { price: number }[] }) => Math.min(...v.services.map((s) => s.price));
export const cardInclude = {
  category: true,
  services: { where: { active: true }, include: { bookings: { select: { review: { select: { rating: true } } } } } },
};

export function VendorCard({ v }: { v: CardVendor }) {
  const r = ratings(v);
  return (
    <Link href={`/vendors/${v.id}`} className="group block">
      <Cover name={v.businessName} />
      <h3 className="mt-3 group-hover:underline">{v.businessName}</h3>
      <p className="text-sm text-ink/65">{v.category.name} in {v.city}</p>
      <p className="mt-1 flex justify-between text-sm">
        <span>{v.services.length ? <>From <b>{naira(fromPrice(v))}</b></> : "Packages coming soon"}</span>
        <span>{r.length ? `★ ${average(r).toFixed(1)} (${r.length})` : "New"}</span>
      </p>
    </Link>
  );
}

export const Notice = ({ error }: { error?: string }) =>
  error ? <p role="alert" className="mb-5 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p> : null;

const colours: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-900", ACCEPTED: "bg-sky-100 text-sky-900", CONFIRMED: "bg-emerald-100 text-emerald-900",
  COMPLETED: "bg-lilac text-plum-dark", DECLINED: "bg-red-100 text-red-900", CANCELLED: "bg-neutral-200", EXPIRED: "bg-neutral-200",
};
export const Status = ({ s }: { s: string }) => (
  <span className={`rounded px-2 py-0.5 text-xs font-semibold ${colours[s]}`}>{s[0] + s.slice(1).toLowerCase()}</span>
);
export const StatusButton = ({ id, to, label }: { id: string; to: string; label: string }) => (
  <form action={updateStatus}>
    <input type="hidden" name="bookingId" value={id} />
    <button name="status" value={to} className="btn-quiet">{label}</button>
  </form>
);
