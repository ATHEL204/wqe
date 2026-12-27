import assert from "node:assert/strict";
import { db } from "../lib/db";
import { changeStatus, requestBooking } from "../lib/booking";

async function main() {
  const service = await db.service.findFirstOrThrow({ where: { vendor: { user: { email: "vendor@eventora.test" } } }, include: { vendor: true } });
  const vendorActor = { id: service.vendor.userId, role: "VENDOR" as const };
  const make = async (n: number) => {
    const u = await db.user.create({ data: { name: "t", email: `t${n}-${Date.now()}@test.local`, passwordHash: "x" } });
    const e = await db.event.create({ data: { customerId: u.id, title: "t", location: "Lagos", budget: 1, date: new Date("2030-03-02") } });
    return { customerId: u.id, eventId: e.id, serviceId: service.id, hours: 4 };
  };
  const [a, b, c] = [await make(1), await make(2), await make(3)];
  try {
    const first = await requestBooking({ ...a, clock: "10:00" });
    const second = await requestBooking({ ...b, clock: "12:00" });
    assert.equal(first.amount, service.price);

    const results = await Promise.allSettled([first, second].map((x) => changeStatus(vendorActor, x.id, "ACCEPTED")));
    assert.equal(results.filter((r) => r.status === "fulfilled").length, 1, "only one overlapping booking may be accepted");

    await assert.rejects(requestBooking({ ...c, clock: "11:00" }), /fully booked/);
    await requestBooking({ ...c, clock: "18:00" });
    await assert.rejects(requestBooking({ ...c, eventId: a.eventId, clock: "20:00" }), /your own events/);
    await assert.rejects(changeStatus({ id: b.customerId, role: "CUSTOMER" }, first.id, "CANCELLED"), /not found/);
    console.log("All booking tests passed.");
  } finally {
    await db.user.deleteMany({ where: { email: { endsWith: "@test.local" } } });
    await db.$disconnect();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
