import { moderate, removeReview } from "@/lib/actions";
import { requireRole } from "@/lib/auth";
import { db } from "@/lib/db";
import { naira } from "@/lib/format";

export default async function Admin() {
  await requireRole("ADMIN");
  const [users, approved, bookings, value, pending, reviews] = await Promise.all([
    db.user.count(), db.vendor.count({ where: { status: "APPROVED" } }), db.booking.count(),
    db.booking.aggregate({ _sum: { amount: true }, where: { status: { in: ["CONFIRMED", "COMPLETED"] } } }),
    db.vendor.findMany({ where: { status: "PENDING" }, include: { category: true, user: { select: { email: true } } } }),
    db.review.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  return (
    <div className="wrap py-10">
      <h1>Admin</h1>
      <dl className="mt-6 grid gap-4 sm:grid-cols-4">{[["Users", users], ["Approved vendors", approved], ["Bookings", bookings], ["Confirmed value", naira(value._sum.amount ?? 0)]].map(([k, n]) => <div key={k} className="panel"><dt className="text-sm text-ink/60">{k}</dt><dd className="font-serif text-2xl">{n}</dd></div>)}</dl>
      <h2 className="mt-10">Vendors waiting for approval</h2>
      {pending.map((v) => (
        <div key={v.id} className="row"><div><b>{v.businessName}</b> ({v.category.name}, {v.city})<p className="text-sm text-ink/60">{v.user.email}. {v.description}</p></div>
          <form action={moderate} className="flex gap-2"><input type="hidden" name="vendorId" value={v.id} /><button name="status" value="APPROVED" className="btn">Approve</button><button name="status" value="REJECTED" className="btn-quiet">Reject</button></form></div>
      ))}
      {!pending.length && <p className="mt-3">No vendors are waiting.</p>}
      <h2 className="mt-10">Recent reviews</h2>
      {reviews.map((r) => <div key={r.id} className="row"><span>{r.rating}★ {r.comment}</span><form action={removeReview}><input type="hidden" name="id" value={r.id} /><button className="btn-quiet">Remove</button></form></div>)}
    </div>
  );
}
