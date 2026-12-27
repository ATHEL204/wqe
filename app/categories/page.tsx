import Link from "next/link";
import { Cover } from "@/components/ui";
import { db } from "@/lib/db";

export default async function Categories() {
  const list = await db.category.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { vendors: { where: { status: "APPROVED" } } } } } });
  return (
    <div className="wrap py-10">
      <h1>Categories</h1>
      <div className="mt-8 grid gap-6 sm:grid-cols-3">
        {list.map((c) => <Link key={c.id} href={`/vendors?category=${c.slug}`}><Cover name={c.name} className="h-28" /><h3 className="mt-2">{c.name}</h3><p className="text-sm text-ink/60">{c._count.vendors} vendors</p></Link>)}
      </div>
    </div>
  );
}
