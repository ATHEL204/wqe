import { db } from "./db";
import type { BookingStatus, Prisma } from "./generated/prisma/client";

/** Statuses that occupy one of the vendor's slots. */
export const HOLDING: BookingStatus[] = ["ACCEPTED", "CONFIRMED"];

export class BookingError extends Error {}

/** Nigeria is UTC+1 all year. */
export const lagos = (date: string, clock: string) => new Date(`${date}T${clock}:00+01:00`);

// Row lock: two requests for the same vendor are processed one after the other.
const lockVendor = (tx: Prisma.TransactionClient, vendorId: string) =>
  tx.$queryRaw`SELECT id FROM "Vendor" WHERE id = ${vendorId} FOR UPDATE`;

async function assertFree(tx: Prisma.TransactionClient, vendorId: string, start: Date, end: Date) {
  const vendor = await tx.vendor.findUniqueOrThrow({ where: { id: vendorId } });
  const date = new Date(start.getTime() + 3600_000).toISOString().slice(0, 10);
  const blocked = await tx.blockedSlot.findFirst({ where: { vendorId, date: new Date(date) } });
  if (blocked) throw new BookingError("The vendor is not available on that date. Pick another day.");
  const taken = await tx.booking.count({
    where: { service: { vendorId }, status: { in: HOLDING }, startTime: { lt: end }, endTime: { gt: start } },
  });
  if (taken >= vendor.capacity) throw new BookingError("The vendor is fully booked for that time. Pick another slot.");
}

export async function requestBooking(input: { customerId: string; eventId: string; serviceId: string; clock: string; hours: number }) {
  const event = await db.event.findFirst({ where: { id: input.eventId, customerId: input.customerId } });
  if (!event) throw new BookingError("Choose one of your own events.");
  const service = await db.service.findFirst({ where: { id: input.serviceId, active: true, vendor: { status: "APPROVED" } } });
  if (!service) throw new BookingError("That service is no longer offered.");

  const start = lagos(event.date.toISOString().slice(0, 10), input.clock);
  const end = new Date(start.getTime() + input.hours * 3600_000);
  if (start <= new Date()) throw new BookingError("That time has already passed.");

  return db.$transaction(async (tx) => {
    await lockVendor(tx, service.vendorId);
    await assertFree(tx, service.vendorId, start, end);
    const duplicate = await tx.booking.findFirst({
      where: { eventId: event.id, serviceId: service.id, status: { in: ["PENDING", ...HOLDING] } },
    });
    if (duplicate) throw new BookingError("You have already requested this service for this event.");
    // The price always comes from the database, never from the browser.
    return tx.booking.create({ data: { eventId: event.id, serviceId: service.id, startTime: start, endTime: end, amount: service.price } });
  });
}

type Actor = { id: string; role: "CUSTOMER" | "VENDOR" | "ADMIN" };

export async function changeStatus(actor: Actor, bookingId: string, next: BookingStatus) {
  const found = await db.booking.findUnique({ where: { id: bookingId }, include: { event: true, service: { include: { vendor: true } } } });
  const isOwner = actor.role === "CUSTOMER" && found?.event.customerId === actor.id;
  const isVendor = actor.role === "VENDOR" && found?.service.vendor.userId === actor.id;
  if (!found || (!isOwner && !isVendor)) throw new BookingError("Booking not found.");

  return db.$transaction(async (tx) => {
    await lockVendor(tx, found.service.vendorId);
    const b = await tx.booking.findUniqueOrThrow({ where: { id: bookingId } });
    const allowed =
      (isVendor && b.status === "PENDING" && (next === "ACCEPTED" || next === "DECLINED")) ||
      (isVendor && b.status === "ACCEPTED" && next === "CONFIRMED") ||
      (b.status === "CONFIRMED" && next === "COMPLETED" && b.endTime <= new Date()) ||
      // Unpaid bookings can be dropped any time; paid ones only before they start,
      // so neither side can erase an event that already happened (or its review).
      (next === "CANCELLED" &&
        ((isOwner && b.status === "PENDING") || b.status === "ACCEPTED" || (b.status === "CONFIRMED" && b.startTime > new Date())));
    if (!allowed) throw new BookingError("That change isn't allowed for this booking right now.");
    if (next === "ACCEPTED") {
      if (found.service.vendor.status !== "APPROVED") throw new BookingError("Your profile must be approved before you can accept requests.");
      if (b.startTime <= new Date()) throw new BookingError("This request has expired.");
      await assertFree(tx, found.service.vendorId, b.startTime, b.endTime);
    }
    return tx.booking.update({ where: { id: bookingId }, data: { status: next } });
  });
}

export const expireStale = () =>
  db.booking.updateMany({ where: { status: "PENDING", startTime: { lte: new Date() } }, data: { status: "EXPIRED" } });
