import { Notice, Status, StatusButton } from "@/components/ui";
import { addService, blockDate, saveProfile, toggleService, unblockDate } from "@/lib/actions";
import { requireRole } from "@/lib/auth";
import { expireStale } from "@/lib/booking";
import { db } from "@/lib/db";
import { average, CITIES, day, naira, time } from "@/lib/format";

export default async function VendorDashboard({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireRole("VENDOR");
  const { error } = await searchParams;
  await expireStale();
  const v = await db.vendor.findUnique({ where: { userId: user.id }, include: { services: { orderBy: { price: "asc" } }, blocks: { orderBy: { date: "asc" } } } });
  const categories = await db.category.findMany({ orderBy: { name: "asc" } });
  const bookings = v ? await db.booking.findMany({ where: { service: { vendorId: v.id } }, include: { service: true, review: true, event: { include: { customer: { select: { name: true } } } } }, orderBy: { startTime: "desc" } }) : [];
  const done = bookings.filter((b) => b.status === "COMPLETED");
  const stars = bookings.flatMap((b) => (b.review ? [b.review.rating] : []));
  const metrics = [
    ["Completed revenue", naira(done.reduce((a, b) => a + b.amount, 0))],
    ["Total bookings", bookings.length],
    ["Pending requests", bookings.filter((b) => b.status === "PENDING").length],
    ["Average rating", stars.length ? `${average(stars).toFixed(1)} / 5` : "No reviews"],
  ];
  return (
    <div className="wrap py-10">
      <h1>{v?.businessName ?? "Set up your business"}</h1>
      {v && v.status !== "APPROVED" && <p className="mt-3 rounded-md bg-amber-100 p-3 text-sm">{v.status === "PENDING" ? "Your profile is waiting for admin approval. Customers can't see it yet." : "Your profile was not approved. Update it and contact us."}</p>}
      <div className="mt-5"><Notice error={error} /></div>
      {v && <dl className="grid gap-4 sm:grid-cols-4">{metrics.map(([k, n]) => <div key={k} className="panel"><dt className="text-sm text-ink/60">{k}</dt><dd className="font-serif text-2xl">{n}</dd></div>)}</dl>}
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_340px]">
        <div>
          <h2>Booking requests</h2>
          {bookings.map((b) => (
            <div key={b.id} className="row">
              <div>{b.event.customer.name} <Status s={b.status} /><p className="text-sm text-ink/60">{b.service.title}, {day(b.startTime)}, {time(b.startTime)} to {time(b.endTime)}, {naira(b.amount)}</p></div>
              <div className="flex gap-2">
                {b.status === "PENDING" && <><StatusButton id={b.id} to="ACCEPTED" label="Accept" /><StatusButton id={b.id} to="DECLINED" label="Decline" /></>}
                {b.status === "ACCEPTED" && <StatusButton id={b.id} to="CONFIRMED" label="Mark payment received" />}
                {b.status === "CONFIRMED" && b.endTime <= new Date() && <StatusButton id={b.id} to="COMPLETED" label="Mark completed" />}
                {(b.status === "ACCEPTED" || (b.status === "CONFIRMED" && b.startTime > new Date())) && <StatusButton id={b.id} to="CANCELLED" label="Cancel" />}
              </div>
            </div>
          ))}
          {!bookings.length && <p className="mt-3">No requests yet.</p>}
          {v && (
            <>
              <h2 className="mt-12">My services</h2>
              {v.services.map((s) => (
                <div key={s.id} className="row"><div>{s.title} {!s.active && "(hidden)"}<p className="text-sm text-ink/60">{naira(s.price)}</p></div>
                  <form action={toggleService}><input type="hidden" name="serviceId" value={s.id} /><button className="btn-quiet">{s.active ? "Hide" : "Show"}</button></form></div>
              ))}
              <form action={addService} className="mt-4 grid gap-3 sm:grid-cols-2">
                <label className="label">Package name<input name="title" required minLength={2} className="field" /></label>
                <label className="label">Price (₦)<input name="price" type="number" min="1000" required className="field" /></label>
                <label className="label sm:col-span-2">What's included<input name="description" required minLength={5} className="field" /></label>
                <button className="btn sm:col-span-2 sm:justify-self-start">Add service</button>
              </form>
              <h2 className="mt-12">Availability</h2>
              <form action={blockDate} className="mt-3 flex items-end gap-3"><label className="label">Date you can't work<input name="date" type="date" required className="field" /></label><button className="btn">Block date</button></form>
              {v.blocks.map((b) => <div key={b.id} className="row">{day(b.date)}<form action={unblockDate}><input type="hidden" name="id" value={b.id} /><button className="btn-quiet">Unblock</button></form></div>)}
            </>
          )}
        </div>
        <form action={saveProfile} className="panel flex flex-col gap-3 self-start">
          <h2>Business profile</h2>
          {v?.status === "APPROVED" && <p className="text-sm text-ink/60">Changing your business name or category hides your profile until an admin approves it again.</p>}
          <label className="label">Business name<input name="businessName" required defaultValue={v?.businessName} className="field" /></label>
          <label className="label">Category<select name="categoryId" defaultValue={v?.categoryId} className="field">{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="label">City<select name="city" defaultValue={v?.city} className="field">{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="label">Description (20 characters or more)<textarea name="description" required minLength={20} maxLength={800} rows={5} defaultValue={v?.description} className="field" /></label>
          <label className="label">Events you can cover at the same time<input name="capacity" type="number" min="1" max="20" defaultValue={v?.capacity ?? 1} className="field" /></label>
          <button className="btn">Save profile</button>
        </form>
      </div>
    </div>
  );
}
