import Link from "next/link";
import { Notice, Status, StatusButton } from "@/components/ui";
import { addReview, createEvent } from "@/lib/actions";
import { requireRole } from "@/lib/auth";
import { expireStale } from "@/lib/booking";
import { db } from "@/lib/db";
import { CITIES, day, naira, time } from "@/lib/format";

export default async function Customer({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireRole("CUSTOMER");
  const { error } = await searchParams;
  await expireStale();
  const events = await db.event.findMany({ where: { customerId: user.id }, orderBy: { date: "desc" } });
  const bookings = await db.booking.findMany({ where: { event: { customerId: user.id } }, include: { event: true, review: true, service: { include: { vendor: true } } }, orderBy: { startTime: "desc" }, take: 50 });
  const favorites = await db.favorite.findMany({ where: { customerId: user.id }, include: { vendor: true } });
  return (
    <div className="wrap py-10">
      <h1>Hello, {user.name}</h1>
      <div className="mt-6"><Notice error={error} /></div>
      <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
        <div>
          <h2>My events</h2>
          {events.map((e) => <div key={e.id} className="row"><div><Link href={`/customer/events/${e.id}`} className="font-semibold text-plum underline">{e.title}</Link><p className="text-sm text-ink/60">{day(e.date)}, {e.location}</p></div><span>{naira(e.budget)}</span></div>)}
          {!events.length && <p className="mt-3">No events yet. Create one to start booking vendors.</p>}

          <h2 className="mt-12">My bookings</h2>
          {bookings.map((b) => (
            <div key={b.id} className="row">
              <div>
                <Link className="font-semibold" href={`/vendors/${b.service.vendorId}`}>{b.service.vendor.businessName}</Link> <Status s={b.status} />
                <p className="text-sm text-ink/60">{b.service.title} for {b.event.title}, {day(b.startTime)} at {time(b.startTime)}, {naira(b.amount)}</p>
              </div>
              {(["PENDING", "ACCEPTED"].includes(b.status) || (b.status === "CONFIRMED" && b.startTime > new Date())) && <StatusButton id={b.id} to="CANCELLED" label="Cancel booking" />}
              {b.status === "CONFIRMED" && b.endTime <= new Date() && <StatusButton id={b.id} to="COMPLETED" label="Mark completed" />}
              {b.status === "COMPLETED" && !b.review && (
                <form action={addReview} className="flex w-full flex-wrap gap-2">
                  <input type="hidden" name="bookingId" value={b.id} />
                  <select name="rating" aria-label="Rating" className="field !w-28">{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} stars</option>)}</select>
                  <input name="comment" required minLength={3} maxLength={600} aria-label="Review" placeholder="How did it go?" className="field !w-auto flex-1" />
                  <button className="btn-quiet">Post review</button>
                </form>
              )}
            </div>
          ))}
          {!bookings.length && <p className="mt-3">No bookings yet. <Link className="text-plum underline" href="/vendors">Explore vendors</Link></p>}
        </div>
        <aside className="space-y-8">
          <form action={createEvent} className="panel flex flex-col gap-3">
            <h2>New event</h2>
            <label className="label">Name<input name="title" required minLength={2} placeholder="Our wedding" className="field" /></label>
            <label className="label">Date<input name="date" type="date" required className="field" /></label>
            <label className="label">City<select name="location" className="field">{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="label">Budget (₦)<input name="budget" type="number" min="0" step="1000" required defaultValue="2000000" className="field" /></label>
            <button className="btn">Create event</button>
          </form>
          <div>
            <h2>Saved vendors</h2>
            {favorites.map((f) => <p key={f.vendorId} className="row"><Link href={`/vendors/${f.vendorId}`} className="underline">{f.vendor.businessName}</Link></p>)}
            {!favorites.length && <p className="mt-2 text-sm">Save vendors from their profile to compare them later.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}
