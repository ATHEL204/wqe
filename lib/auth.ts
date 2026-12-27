import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "./db";

export type Role = "CUSTOMER" | "VENDOR" | "ADMIN";

export const { handlers, auth, signIn, signOut } = NextAuth({
  session: { strategy: "jwt" },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(c) {
        const user = await db.user.findUnique({ where: { email: String(c.email).toLowerCase() } });
        if (!user || !(await bcrypt.compare(String(c.password), user.passwordHash))) return null;
        return { id: user.id, name: user.name, email: user.email };
      },
    }),
  ],
});

/** Reads the role from the database on each call, so a stale cookie can't grant access. */
export async function currentUser() {
  const session = await auth();
  const email = session?.user?.email;
  if (!email) return null;
  return db.user.findUnique({ where: { email }, select: { id: true, name: true, role: true } });
}

export const home = (role: Role) => (role === "ADMIN" ? "/admin" : role === "VENDOR" ? "/vendor" : "/customer");

export async function requireRole(role: Role) {
  const user = await currentUser();
  if (!user) redirect("/login");
  if (user.role !== role) redirect(home(user.role));
  return user;
}
