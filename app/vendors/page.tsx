import Link from "next/link";
import { VendorCard, cardInclude, ratings, fromPrice } from "@/components/ui";
import { db } from "@/lib/db";
import { average, CITIES } from "@/lib/format";
import { HOLDING } from "@/lib/booking";

const PER_PAGE = 9;

export default async function Explore({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const on = p.date && !Number.isNaN(Date.parse(p.date)) ? new Date(p.date) : null;
  const dayStart = on && new Date(on.getTime() - 3600_000);
  const categories = await db.category.findMany({ orderBy: { name: "asc" } });
  const all = await db.vendor.findMany({
    where: {
      status: "APPROVED",
      ...(p.category && { category: { slug: p.category } }),
      ...(p.city && { city: p.city }),
      ...(p.q && { OR: [{ businessName: { contains: p.q, mode: "insensitive" } }, { description: { contains: p.q, mode: "insensitive" } }] }),
      ...(on && { blocks: { none: { date: on } } }),
    },
    include: {
      ...cardInclude,
      services: {
        where: { active: true },
        include: { bookings: { select: { status: true, startTime: true, review: { select: { rating: true } } } } },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  // Price, rating and capacity are derived values; filtering here is fine at demo scale.
  const max = Number(p.max) || Infinity, min = Number(p.min) || 0, stars = Number(p.rating) || 0;
  const list = all.filter((v) => {
    const price = v.services.length ? fromPrice(v) : null;
    if ((p.min || p.max) && (price === null || price < min || price > max)) return false;
    if (stars && average(ratings(v)) < stars) return false;
    if (dayStart) {
      const held = v.services.flatMap((s) => s.bookings).filter((b) => HOLDING.includes(b.status) && b.startTime >= dayStart && +b.startTime < +dayStart + 86400_000);
      if (held.length >= v.capacity) return false;
    }
    return true;
  });
  const pages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number(p.page) || 1));
  const link = (n: number) => "/vendors?" + new URLSearchParams({ ...(p as Record<string, string>), page: String(n) });

  return (
    <div className="wrap grid gap-10 py-10 lg:grid-cols-[240px_1fr]">
      <form className="flex flex-col gap-4 self-start rounded-lg bg-lilac p-5">
        <label className="label">Search<input name="q" defaultValue={p.q} className="field" placeholder="Name or keyword" /></label>
        <label className="label">Category<select name="category" defaultValue={p.category} className="field"><option value="">All categories</option>{categories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></label>
        <label className="label">City<select name="city" defaultValue={p.city} className="field"><option value="">All cities</option>{CITIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="label">Min ₦<input name="min" type="number" min="0" defaultValue={p.min} className="field" /></label>
          <label className="label">Max ₦<input name="max" type="number" min="0" defaultValue={p.max} className="field" /></label>
        </div>
        <label className="label">Rating<select name="rating" defaultValue={p.rating} className="field"><option value="">Any rating</option><option value="4">4 stars and up</option><option value="4.5">4.5 stars and up</option></select></label>
        <label className="label">Free on<input name="date" type="date" defaultValue={p.date} className="field" /></label>
        <button className="btn">Show vendors</button>
        <Link href="/vendors" className="text-center text-sm text-plum underline">Clear filters</Link>
      </form>
      <section>
        <h1>Explore vendors</h1>
        <p className="mt-2 text-sm text-ink/60">{list.length} verified {list.length === 1 ? "vendor" : "vendors"}</p>
        {list.length === 0 && <p className="mt-8">No vendors match these filters. Try a wider price range or another city.</p>}
        <div className="mt-6 grid gap-7 sm:grid-cols-2 xl:grid-cols-3">{list.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((v) => <VendorCard key={v.id} v={v} />)}</div>
        {pages > 1 && (
          <nav aria-label="Pages" className="mt-10 flex items-center gap-4">
            {page > 1 && <Link className="btn-quiet" href={link(page - 1)}>Previous</Link>}
            <span className="text-sm">Page {page} of {pages}</span>
            {page < pages && <Link className="btn-quiet" href={link(page + 1)}>Next</Link>}
          </nav>
        )}
      </section>
    </div>
  );
}
