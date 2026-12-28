"use server";
import bcrypt from "bcryptjs";
import { AuthError } from "next-auth";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "./db";
import { home, requireRole, currentUser, signIn, signOut } from "./auth";
import { BookingError, changeStatus, requestBooking } from "./booking";

const obj = (f: FormData) => Object.fromEntries(f);
const back = (path: string, error: string): never => redirect(`${path}?error=${encodeURIComponent(error)}`);
function parse<T extends z.ZodType>(schema: T, f: FormData, path: string): z.infer<T> {
  const r = schema.safeParse(obj(f));
  if (!r.success) back(path, `Check the ${String(r.error.issues[0].path[0])} field and try again.`);
  return r.data as z.infer<T>;
}
const text = (min: number, max: number) => z.string().trim().min(min).max(max);
const money = z.coerce.number().int().min(0).max(1_000_000_000);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export async function register(f: FormData) {
  const d = parse(z.object({
    name: text(2, 80), email: z.email().toLowerCase(), password: z.string().min(8).max(72),
    role: z.enum(["CUSTOMER", "VENDOR"]),
  }), f, "/register");
  if (await db.user.findUnique({ where: { email: d.email } })) back("/register", "That email already has an account. Log in instead.");
  await db.user.create({ data: { name: d.name, email: d.email, role: d.role, passwordHash: await bcrypt.hash(d.password, 10) } });
  await signIn("credentials", { email: d.email, password: d.password, redirectTo: home(d.role) });
}

export async function login(f: FormData) {
  const email = String(f.get("email")).toLowerCase();
  const user = await db.user.findUnique({ where: { email } });
  try {
    await signIn("credentials", { email, password: f.get("password"), redirectTo: user ? home(user.role) : "/" });
  } catch (e) {
    if (e instanceof AuthError) back("/login", "Email or password is incorrect.");
    throw e;
  }
}

export async function logout() {
  await signOut({ redirectTo: "/" });
}

export async function createEvent(f: FormData) {
  const user = await requireRole("CUSTOMER");
  const d = parse(z.object({ title: text(2, 80), date, location: text(2, 80), budget: money }), f, "/customer");
  const when = new Date(d.date);
  if (!(when > new Date())) back("/customer", "Choose a future date.");
  const event = await db.event.create({ data: { ...d, date: when, customerId: user.id } });
  redirect(`/customer/events/${event.id}`);
}

export async function saveBudget(f: FormData) {
  const user = await requireRole("CUSTOMER");
  const event = await db.event.findFirstOrThrow({ where: { id: String(f.get("eventId")), customerId: user.id } });
  for (const c of await db.category.findMany()) {
    const amount = money.safeParse(f.get(c.id) || 0);
    if (!amount.success) continue;
    await db.budgetItem.upsert({
      where: { eventId_categoryId: { eventId: event.id, categoryId: c.id } },
      create: { eventId: event.id, categoryId: c.id, amount: amount.data },
      update: { amount: amount.data },
    });
  }
  revalidatePath(`/customer/events/${event.id}`);
}

export async function book(f: FormData) {
  const vendorPath = `/vendors/${encodeURIComponent(String(f.get("vendorId")))}`;
  const user = await requireRole("CUSTOMER");
  const d = parse(z.object({
    eventId: z.string(), serviceId: z.string(),
    clock: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), hours: z.coerce.number().int().min(1).max(12),
  }), f, vendorPath);
  try {
    await requestBooking({ ...d, customerId: user.id });
  } catch (e) {
    if (e instanceof BookingError) back(vendorPath, e.message);
    throw e;
  }
  redirect(`/customer/events/${d.eventId}`);
}

export async function updateStatus(f: FormData) {
  const user = await currentUser();
  if (!user) redirect("/login");
  const next = z.enum(["ACCEPTED", "DECLINED", "CONFIRMED", "COMPLETED", "CANCELLED"]).parse(f.get("status"));
  try {
    await changeStatus(user, String(f.get("bookingId")), next);
  } catch (e) {
    if (e instanceof BookingError) back(home(user.role), e.message);
    throw e;
  }
  revalidatePath("/", "layout");
}

export async function addReview(f: FormData) {
  const user = await requireRole("CUSTOMER");
  const d = parse(z.object({ bookingId: z.string(), rating: z.coerce.number().int().min(1).max(5), comment: text(3, 600) }), f, "/customer");
  const b = await db.booking.findFirst({ where: { id: d.bookingId, status: "COMPLETED", event: { customerId: user.id }, review: null } });
  if (!b) back("/customer", "Only completed bookings can be reviewed, once each.");
  await db.review.create({ data: { ...d, customerId: user.id } });
  revalidatePath("/", "layout");
}

export async function toggleFavorite(f: FormData) {
  const user = await requireRole("CUSTOMER");
  const key = { customerId: user.id, vendorId: String(f.get("vendorId")) };
  const found = await db.favorite.findUnique({ where: { customerId_vendorId: key } });
  if (found) await db.favorite.delete({ where: { customerId_vendorId: key } });
  else await db.favorite.create({ data: key });
  revalidatePath("/", "layout");
}

export async function saveProfile(f: FormData) {
  const user = await requireRole("VENDOR");
  const d = parse(z.object({
    businessName: text(2, 80), description: text(20, 800), city: text(2, 40),
    categoryId: z.string(), capacity: z.coerce.number().int().min(1).max(20),
  }), f, "/vendor");
  const old = await db.vendor.findUnique({ where: { userId: user.id } });
  // Admin approval covers the business name and category: changing either, or
  // editing a rejected profile, sends it back into the approval queue.
  const review = old && (old.status === "REJECTED" || old.businessName !== d.businessName || old.categoryId !== d.categoryId);
  const resubmit = review ? { status: "PENDING" as const } : {};
  await db.vendor.upsert({ where: { userId: user.id }, create: { ...d, userId: user.id }, update: { ...d, ...resubmit } });
  revalidatePath("/vendor");
}

const myVendor = async () => {
  const user = await requireRole("VENDOR");
  const vendor = await db.vendor.findUnique({ where: { userId: user.id } });
  if (!vendor) back("/vendor", "Save your business profile first.");
  return vendor!;
};

export async function addService(f: FormData) {
  const vendor = await myVendor();
  const d = parse(z.object({ title: text(2, 80), description: text(5, 300), price: money.min(1000) }), f, "/vendor");
  await db.service.create({ data: { ...d, vendorId: vendor.id } });
  revalidatePath("/vendor");
}

export async function toggleService(f: FormData) {
  const vendor = await myVendor();
  const s = await db.service.findFirstOrThrow({ where: { id: String(f.get("serviceId")), vendorId: vendor.id } });
  await db.service.update({ where: { id: s.id }, data: { active: !s.active } });
  revalidatePath("/vendor");
}

export async function blockDate(f: FormData) {
  const vendor = await myVendor();
  const d = parse(z.object({ date }), f, "/vendor");
  const key = { vendorId: vendor.id, date: new Date(d.date) };
  await db.blockedSlot.upsert({ where: { vendorId_date: key }, create: key, update: {} });
  revalidatePath("/vendor");
}

export async function unblockDate(f: FormData) {
  const vendor = await myVendor();
  await db.blockedSlot.deleteMany({ where: { id: String(f.get("id")), vendorId: vendor.id } });
  revalidatePath("/vendor");
}

export async function moderate(f: FormData) {
  await requireRole("ADMIN");
  const status = z.enum(["APPROVED", "REJECTED"]).parse(f.get("status"));
  await db.vendor.update({ where: { id: String(f.get("vendorId")) }, data: { status } });
  revalidatePath("/", "layout");
}

export async function removeReview(f: FormData) {
  await requireRole("ADMIN");
  await db.review.delete({ where: { id: String(f.get("id")) } });
  revalidatePath("/", "layout");
}
