import Link from "next/link";
import BudgetHero from "@/components/BudgetHero";
import { Cover, VendorCard, cardInclude } from "@/components/ui";
import { db } from "@/lib/db";
import { CITIES } from "@/lib/format";

export default async function Home() {
  const categories = await db.category.findMany({ orderBy: { name: "asc" } });
  // One vendor per category, so the homepage shows the range.
  const featured = await db.vendor.findMany({ where: { status: "APPROVED" }, include: cardInclude, distinct: ["categoryId"], orderBy: { createdAt: "asc" }, take: 4 });
  return (
    <>
      <section className="wrap grid items-center gap-10 py-12 lg:grid-cols-2 lg:py-20">
        <div>
          <h1 className="lg:text-6xl">Great events start with the right people.</h1>
          <p className="mt-5 max-w-md text-lg text-ink/70">Discover talented vendors for your next unforgettable event, and see what your budget covers before you book.</p>
          <form action="/vendors" className="mt-8 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
            <label className="label">Service
              <select name="category" className="field"><option value="">What do you need?</option>{categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select>
            </label>
            <label className="label">Location
              <select name="city" className="field"><option value="">Anywhere in Nigeria</option>{CITIES.map((c) => <option key={c}>{c}</option>)}</select>
            </label>
            <button className="btn">Find a vendor</button>
          </form>
        </div>
        <BudgetHero />
      </section>

      <section className="wrap py-10">
        <h2>Explore by category</h2>
        <ul className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {categories.map((c) => <li key={c.id}><Link href={`/vendors?category=${c.slug}`} className="block"><Cover name={c.name} className="h-16" /><span className="mt-2 block text-sm font-medium">{c.name}</span></Link></li>)}
        </ul>
      </section>

      <section className="wrap py-10">
        <div className="flex items-baseline justify-between"><h2>Featured vendors</h2><Link href="/vendors" className="text-sm font-semibold text-plum">See all vendors</Link></div>
        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">{featured.map((v) => <VendorCard key={v.id} v={v} />)}</div>
      </section>

      <section className="my-10 bg-lilac py-14">
        <div className="wrap">
          <h2>How it works</h2>
          <ol className="mt-6 grid list-decimal gap-8 pl-5 md:grid-cols-4">
            {[["Create your event", "Add the date, city and budget."], ["Choose vendors", "Compare packages, prices and reviews."], ["Send a request", "The vendor accepts or declines your time slot."], ["Celebrate", "After the event, leave a review."]].map(([t, d]) => <li key={t}><h3>{t}</h3><p className="mt-1 text-sm text-ink/70">{d}</p></li>)}
          </ol>
        </div>
      </section>

      <section className="wrap py-10">
        <h2>Popular event types</h2>
        <p className="mt-3 max-w-xl text-ink/70">Weddings, traditional engagements, birthdays, naming ceremonies, corporate events and graduations.</p>
        <h2 className="mt-12">What customers say</h2>
        <p className="mt-1 text-sm text-ink/60">Demo testimonials, written to show the layout.</p>
        <div className="mt-5 grid gap-6 md:grid-cols-2">
          <blockquote className="border-l-4 border-gold pl-4">“I planned the whole engagement from one screen and knew where every naira went.”<footer className="mt-2 text-sm text-ink/60">Demo customer, Lagos</footer></blockquote>
          <blockquote className="border-l-4 border-gold pl-4">“Comparing caterers side by side saved me a week of phone calls.”<footer className="mt-2 text-sm text-ink/60">Demo customer, Abuja</footer></blockquote>
        </div>
      </section>

      <section className="wrap mt-10 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-gold bg-gold/10 py-8">
        <div><h2>Do you work events?</h2><p className="mt-1 text-ink/70">List your services and manage booking requests in one place.</p></div>
        <Link href="/register?as=vendor" className="btn">Become a vendor</Link>
      </section>
    </>
  );
}
