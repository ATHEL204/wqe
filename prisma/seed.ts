import bcrypt from "bcryptjs";
import { db } from "../lib/db";

// All people, businesses, prices and reviews below are fictional demo data.
const categories: [string, string, string[], number][] = [
  ["Photography", "photography", ["Lumiere Studios", "Golden Hour Lens", "Adire Frames", "Stillwater Pictures"], 150000],
  ["Catering", "catering", ["The Royal Feast", "Mama Ronke Kitchen", "Pepper & Palm", "Jollof Republic"], 100000],
  ["DJs and music", "music", ["DJ Kazeem Live", "Rhythm Yard", "Highlife Collective"], 80000],
  ["Decoration", "decoration", ["Bloom Events", "Velvet Arch", "Ivory Canopy", "Zuma Styling"], 250000],
  ["Makeup artists", "makeup", ["Glow by Amaka", "Sade Beauty Atelier", "Halima Faces"], 45000],
  ["Event venues", "venues", ["The Orchid Hall", "Lagoon Pavilion", "Maitama Gardens", "Coal City Banquet"], 500000],
  ["Cake makers", "cakes", ["Sugar Crown", "Tier & Crumb", "Ada's Cake House"], 40000],
  ["MCs", "mcs", ["MC Tunde Bright", "Voice of the Day", "Chioma Hosts"], 70000],
  ["Videography", "videography", ["Reel Vows", "Motion Heritage"], 180000],
];
const cities = ["Lagos", "Lagos", "Abuja", "Port Harcourt", "Lagos", "Ibadan", "Enugu"];
const notes = ["Arrived early and handled every detail calmly.", "Good work and clear communication.", "Our guests are still talking about it."];

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("The seed wipes all data. It will not run in production.");
  if ((process.env.SEED_ADMIN_PASSWORD?.length ?? 0) < 12) throw new Error("Set SEED_ADMIN_PASSWORD (12+ characters) in .env first.");
  await db.review.deleteMany(); await db.booking.deleteMany(); await db.event.deleteMany();
  await db.favorite.deleteMany(); await db.vendor.deleteMany(); await db.category.deleteMany(); await db.user.deleteMany();

  const passwordHash = await bcrypt.hash("demo1234", 10);
  const user = (name: string, email: string, role: "CUSTOMER" | "VENDOR" | "ADMIN") =>
    db.user.create({ data: { name, email, role, passwordHash } });
  // The admin password is private: set SEED_ADMIN_PASSWORD, because this file is public on GitHub.
  const adminPassword = process.env.SEED_ADMIN_PASSWORD;
  if (!adminPassword || adminPassword.length < 12) throw new Error("Set SEED_ADMIN_PASSWORD (12+ characters) in .env first.");
  await db.user.create({ data: { name: "Admin", email: "admin@eventora.test", role: "ADMIN", passwordHash: await bcrypt.hash(adminPassword, 10) } });
  const customer = await user("Demo Customer", "customer@eventora.test", "CUSTOMER");

  const past = await db.event.create({
    data: { customerId: customer.id, title: "Engagement party (past)", date: new Date("2026-06-13"), location: "Lagos", budget: 3000000 },
  });

  let n = 0;
  for (const [name, slug, names, base] of categories) {
    const category = await db.category.create({ data: { name, slug } });
    for (const businessName of names) {
      const i = n++;
      const owner = await user(`${businessName} owner`, i === 0 ? "vendor@eventora.test" : `vendor${i}@eventora.test`, "VENDOR");
      const price = base + (i % 4) * Math.round(base / 5);
      const vendor = await db.vendor.create({
        data: {
          userId: owner.id, businessName, categoryId: category.id, city: cities[i % cities.length], status: "APPROVED",
          capacity: slug === "catering" ? 2 : 1,
          description: `${businessName} is a fictional demo business offering ${name.toLowerCase()} for weddings, birthdays and corporate events.`,
          services: {
            create: [
              { title: "Essential package", price, description: "Up to 5 hours, for small and mid-size gatherings." },
              { title: "Signature package", price: price * 2, description: "Full-day coverage with an extended team." },
            ],
          },
        },
        include: { services: true },
      });
      const start = new Date(Date.UTC(2026, 5, 13, 9));
      const booking = await db.booking.create({
        data: { eventId: past.id, serviceId: vendor.services[0].id, amount: price, status: "COMPLETED", startTime: start, endTime: new Date(+start + 4 * 3600_000) },
      });
      // Leave the first few unreviewed so the review form can be demonstrated.
      if (i > 0) await db.review.create({ data: { bookingId: booking.id, customerId: customer.id, rating: i % 3 === 1 ? 4 : 5, comment: notes[i % 3] } });
    }
  }
  console.log(`Seeded ${n} vendors.`);
}
main().finally(() => db.$disconnect());
