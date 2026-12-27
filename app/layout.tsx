import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { currentUser, home } from "@/lib/auth";
import { logout } from "@/lib/actions";

export const metadata: Metadata = { title: "eventora. Find. Book. Celebrate.", description: "Everything your event needs, in one place." };
export const dynamic = "force-dynamic";

export default async function Layout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="en-NG">
      <body className="flex min-h-screen flex-col">
        <header className="border-b border-ink/10">
          <nav className="wrap flex flex-wrap items-center gap-x-6 gap-y-2 py-4 text-sm font-medium">
            <Link href="/" className="mr-auto font-serif text-2xl text-plum">eventora.</Link>
            <Link href="/vendors">Explore</Link>
            <Link href="/about">About</Link>
            {user ? (
              <>
                <Link href={home(user.role)}>Dashboard</Link>
                <form action={logout}><button className="btn-quiet">Log out</button></form>
              </>
            ) : (
              <>
                <Link href="/login">Log in</Link>
                <Link href="/register?as=vendor" className="btn">Become a vendor</Link>
              </>
            )}
          </nav>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="mt-20 bg-plum-dark py-10 text-sm text-white/85">
          <div className="wrap flex flex-wrap justify-between gap-6">
            <p><span className="font-serif text-xl text-white">eventora.</span><br />Everything your event needs, in one place.</p>
            <p className="flex gap-5"><Link href="/categories">Categories</Link><Link href="/about">About us</Link><Link href="/contact">Contact us</Link></p>
            <p className="w-full text-white/60">Demo project. Vendors, prices and reviews are fictional.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
