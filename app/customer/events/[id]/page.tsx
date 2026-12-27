import Link from "next/link";
import { notFound } from "next/navigation";
import { Status } from "@/components/ui";
import { saveBudget } from "@/lib/actions";
import { requireRole } from "@/lib/auth";
import { HOLDING } from "@/lib/booking";
import { db } from "@/lib/db";
import { day, naira, time } from "@/lib/format";

export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireRole("CUSTOMER");
  const { id } = await params;
  const event = await db.event.findFirst({
    where: { id, customerId: user.id },
    include: { items: true, bookings: { include: { service: { include: { vendor: true } } }, orderBy: { startTime: "asc" } } },
  });
  if (!event) notFound();
  const categories = await db.category.findMany({ orderBy: { name: "asc" } });
  const live = event.bookings.filter((b) => ["PENDING", ...HOLDING, "COMPLETED"].includes(b.status));
  const rows = categories.map((c) => ({
    ...c,
    planned: event.items.find((i) => i.categoryId === c.id)?.amount ?? 0,
    booked: live.filter((b) => b.service.vendor.categoryId === c.id).reduce((a, b) => a + b.amount, 0),
  }));
  const planned = rows.reduce((a, r) => a + r.planned, 0);
  const booked = rows.reduce((a, r) => a + r.booked, 0);
  // For each category: the best-priced vendors that fit what was set aside and aren't booked yet.
  const ideas = await Promise.all(rows.filter((r) => r.planned > 0 && !r.booked).map(async (r) => ({
    ...r,
    services: await db.service.findMany({
      where: { active: true, price: { lte: r.planned }, vendor: { status: "APPROVED", categoryId: r.id, city: event.location, blocks: { none: { date: event.date } } } },
      include: { vendor: true }, orderBy: { price: "desc" }, take: 3,
    }),
  })));
  return (
    <div className="wrap py-10">
      <Link href="/customer" className="text-sm text-plum underline">Back to dashboard</Link>
      <h1 className="mt-3">{event.title}</h1>
      <p className="mt-2 text-ink/65">{day(event.date)} in {event.location}</p>
      <dl className="mt-6 grid gap-4 rounded-lg bg-plum-dark p-6 text-white sm:grid-cols-4">
        {[["Budget", event.budget], ["Planned", planned], ["Booked or requested", booked], ["Left after bookings", event.budget - booked]].map(([k, n]) => (
          <div key={k}><dt className="text-sm text-white/70">{k}</dt><dd className={`font-serif text-2xl ${(n as number) < 0 ? "text-red-300" : ""}`}>{naira(n as number)}</dd></div>
        ))}
      </dl>
      {planned > event.budget && <p role="alert" className="mt-3 text-sm text-red-700">Your plan is {naira(planned - event.budget)} over budget.</p>}
      <div className="mt-10 grid gap-12 lg:grid-cols-2">
        <form action={saveBudget}>
          <h2>Budget planner</h2>
          <input type="hidden" name="eventId" value={event.id} />
          {rows.map((r) => (
            <label key={r.id} className="row !py-2 text-sm"><span>{r.name}{r.booked > 0 && <span className="block text-ink/60">{naira(r.booked)} booked</span>}</span><input name={r.id} type="number" min="0" step="1000" defaultValue={r.planned || ""} placeholder="0" className="field !w-40" /></label>
          ))}
          <button className="btn mt-4">Save budget</button>
        </form>
        <div>
          <h2>Bookings</h2>
          {event.bookings.map((b) => <div key={b.id} className="row"><div>{b.service.vendor.businessName} <Status s={b.status} /><p className="text-sm text-ink/60">{b.service.title}, {time(b.startTime)} to {time(b.endTime)}</p></div>{naira(b.amount)}</div>)}
          {!event.bookings.length && <p className="mt-3">Nothing booked yet.</p>}
          <h2 className="mt-10">Vendors within your plan</h2>
          {!ideas.length && <p className="mt-3 text-sm">Set aside an amount for a category and save to see vendors in {event.location} that fit.</p>}
          {ideas.map((c) => (
            <div key={c.id} className="mt-4"><h3>{c.name}</h3>
              {c.services.map((s) => <p key={s.id} className="row !py-2 text-sm"><Link className="text-plum underline" href={`/vendors/${s.vendorId}`}>{s.vendor.businessName}, {s.title}</Link>{naira(s.price)}</p>)}
              {!c.services.length && <p className="text-sm text-ink/60">No packages under {naira(c.planned)} in {event.location}.</p>}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
