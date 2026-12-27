import Link from "next/link";
import { Notice } from "@/components/ui";
import { login } from "@/lib/actions";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <div className="wrap max-w-sm py-14">
      <h1>Log in</h1>
      <div className="mt-6"><Notice error={error} /></div>
      <form action={login} className="flex flex-col gap-4">
        <label className="label">Email<input name="email" type="email" required autoComplete="email" className="field" /></label>
        <label className="label">Password<input name="password" type="password" required autoComplete="current-password" className="field" /></label>
        <button className="btn">Log in</button>
      </form>
      <p className="mt-5 text-sm">New here? <Link href="/register" className="text-plum underline">Create an account</Link></p>
      {process.env.DEMO_MODE === "true" && <p className="mt-6 rounded-md bg-lilac p-4 text-sm">Demo accounts: customer@eventora.test or vendor@eventora.test, password demo1234.</p>}
    </div>
  );
}
