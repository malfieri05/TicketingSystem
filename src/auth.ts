import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { compare } from "bcryptjs";
import { prisma } from "@/lib/db";
import { z } from "zod";

// Prototype: fallback so app works without .env. Set AUTH_SECRET in production.
const secret =
  process.env.AUTH_SECRET || "dev-prototype-secret-change-in-production";

const signInSchema = z.object({
  email: z.string().min(1, "Email is required").email("Invalid email"),
  password: z.string().min(1, "Password is required"),
});

declare module "next-auth" {
  interface User {
    role?: string;
    locationId?: string | null;
  }

  interface Session {
    user: {
      id: string;
      email: string;
      name?: string | null;
      role: string;
      locationId?: string | null;
    };
  }
}


export const { handlers, signIn, signOut, auth } = NextAuth({
  secret,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: async (credentials) => {
        try {
          const parsed = signInSchema.safeParse(credentials);
          if (!parsed.success) return null;

          const email = String(parsed.data.email).trim().toLowerCase();
          const user = await prisma.user.findUnique({
            where: { email },
          });
          if (!user?.passwordHash) return null;

          const valid = await compare(parsed.data.password, user.passwordHash);
          if (!valid) return null;

          return {
            id: user.id,
            email: user.email,
            name: user.name,
            role: String(user.role),
            locationId: user.locationId ?? undefined,
          };
        } catch (err) {
          if (process.env.NODE_ENV === "development") {
            console.error("[auth] authorize error:", err);
          }
          return null;
        }
      },
    }),
  ],
  callbacks: {
    jwt: async ({ token, user }) => {
      try {
        if (user) {
          (token as { id?: string; role?: string; locationId?: string | null }).id = String(user.id);
          (token as { id?: string; role?: string; locationId?: string | null }).role = user.role ? String(user.role) : "REQUESTER";
          (token as { id?: string; role?: string; locationId?: string | null }).locationId = user.locationId ?? null;
        }
        return token;
      } catch (err) {
        if (process.env.NODE_ENV === "development") console.error("[auth] jwt callback error:", err);
        throw err;
      }
    },
    session: async ({ session, token }) => {
      try {
        const t = token as { id?: string; role?: string; locationId?: string | null };
        if (session.user) {
          session.user.id = t.id ?? "";
          session.user.role = t.role ?? "REQUESTER";
          session.user.locationId = t.locationId ?? undefined;
        }
        return session;
      } catch (err) {
        if (process.env.NODE_ENV === "development") console.error("[auth] session callback error:", err);
        throw err;
      }
    },
  },
  pages: {
    signIn: "/login",
  },
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
});
