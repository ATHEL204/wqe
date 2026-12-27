import Link from "next/link";
import { notFound } from "next/navigation";
import { Cover, Notice, ratings } from "@/components/ui";
import { book, toggleFavorite } from "@/lib/actions";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { average, day, naira } from "@/lib/format";

export default async function VendorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id } = await params;
  const { error } = await searchParams;
  const v = await db.vendor.findFirst({
    where: { id, status: "APPROVED" },
    include: {
      category: true,
      services: { where: { active: true }, orderBy: { price: "asc" }, include: { bookings: { include: { review: { include: { customer: { select: { name: true } } } } } } } },
      blocks: { where: { date: { gte: new Date() } }, orderBy: { date: "asc" } },
    },
  });
  if (!v) notFound();
  const user = await currentUser();
  const events = user?.role === "CUSTOMER" ? await db.event.findMany({ where: { customerId: user.id, date: { gt: new Date() } }, orderBy: { date: "asc" } }) : [];
  const saved = user?.role === "CUSTOMER" && (await db.favorite.findUnique({ where: { customerId_vendorId: { customerId: user.id, vendorId: v.id } } }));
  const reviews = v.services.flatMap((s) => s.bookings.flatMap((b) => (b.review ? [b.review] : [])));
  const r = ratings(v);

  return (
    <div className="wrap py-8">
      <Cover name={v.businessName} className="h-52" />
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_340px]">
        <div>
          <h1>{v.businessName}</h1>
          <p className="mt-2 text-ink/65">{v.category.name} in {v.city}. {r.length ? `★ ${average(r).toFixed(1)} from ${r.length} ${r.length === 1 ? "review" : "reviews"}` : "No reviews yet"}</p>
          <p className="mt-4 max-w-prose">{v.description}</p>
          <h2 className="mt-10">Packages</h2>
          {v.services.map((s) => (
            <div key={s.id} className="row"><div><h3>{s.title}</h3><p className="text-sm text-ink/65">{s.description}</p></div><b>{naira(s.price)}</b></div>
          ))}
          <h2 className="mt-10">Unavailable dates</h2>
          <p className="mt-2 text-sm">{v.blocks.length ? v.blocks.map((b) => day(b.date)).join(", ") : "No dates are blocked. The time slot is checked when you send a request."}</p>
          <h2 className="mt-10">Reviews</h2>
          {reviews.map((x) => (
            <div key={x.id} className="border-b border-ink/10 py-4"><p aria-label={`${x.rating} out of 5`} className="text-gold">{"★".repeat(x.rating)}</p><p>{x.comment}</p><p className="text-sm text-ink/60">{x.customer.name}</p></div>
          ))}
          {!reviews.length && <p className="mt-2 text-sm">Reviews appear after completed bookings.</p>}
        </div>

        <aside className="panel self-start">
          <h2>Request a booking</h2>
          <Notice error={error} />
          {!user && <p className="mt-3 text-sm"><Link href="/login" className="btn w-full">Log in to book</Link></p>}
          {user && user.role !== "CUSTOMER" && <p className="mt-3 text-sm">Only customer accounts can send booking requests.</p>}
          {user?.role === "CUSTOMER" && !events.length && <p className="mt-3 text-sm">Create an event first, then come back to book. <Link className="text-plum underline" href="/customer">Create an event</Link></p>}
          {events.length > 0 && v.services.length > 0 && (
            <form action={book} className="mt-4 flex flex-col gap-3">
              <input type="hidden" name="vendorId" value={v.id} />
              <label className="label">Event<select name="eventId" className="field">{events.map((e) => <option key={e.id} value={e.id}>{e.title}, {day(e.date)}</option>)}</select></label>
              <label className="label">Package<select name="serviceId" className="field">{v.services.map((s) => <option key={s.id} value={s.id}>{s.title}: {naira(s.price)}</option>)}</select></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="label">Start time<input name="clock" type="time" required defaultValue="12:00" className="field" /></label>
                <label className="label">Hours<input name="hours" type="number" min="1" max="12" defaultValue="4" required className="field" /></label>
              </div>
              <button className="btn">Send booking request</button>
              <p className="text-xs text-ink/60">You pay nothing now. The vendor accepts or declines first.</p>
            </form>
          )}
          {user?.role === "CUSTOMER" && (
            <form action={toggleFavorite} className="mt-4"><input type="hidden" name="vendorId" value={v.id} /><button className="btn-quiet w-full">{saved ? "Remove from saved" : "Save vendor"}</button></form>
          )}
        </aside>
      </div>
    </div>
  );
}
