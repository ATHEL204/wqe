import { Notice } from "@/components/ui";
import { register } from "@/lib/actions";

export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string; as?: string }> }) {
  const { error, as } = await searchParams;
  return (
    <div className="wrap max-w-sm py-14">
      <h1>Create your account</h1>
      <div className="mt-6"><Notice error={error} /></div>
      <form action={register} className="flex flex-col gap-4">
        <label className="label">I want to<select name="role" defaultValue={as === "vendor" ? "VENDOR" : "CUSTOMER"} className="field"><option value="CUSTOMER">Plan and book events</option><option value="VENDOR">Offer my services</option></select></label>
        <label className="label">Name<input name="name" required minLength={2} className="field" /></label>
        <label className="label">Email<input name="email" type="email" required className="field" /></label>
        <label className="label">Password (8 characters or more)<input name="password" type="password" required minLength={8} className="field" /></label>
        <button className="btn">Create account</button>
      </form>
    </div>
  );
}
