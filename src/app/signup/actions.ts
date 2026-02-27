"use server";

import { hash } from "bcryptjs";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { z } from "zod";

const signUpSchema = z.object({
  email: z.string().min(1).email("Invalid email"),
  password: z.string().min(4, "Use at least 4 characters"),
  name: z.string().max(100).optional(),
});

function redirectError(message: string) {
  redirect("/signup?error=" + encodeURIComponent(message));
}

export async function signUpAction(formData: FormData) {
  const raw = {
    email: formData.get("email"),
    password: formData.get("password"),
    name: formData.get("name"),
  };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    redirectError(parsed.error.flatten().formErrors[0] ?? "Invalid input");
  }
  const data = parsed.data as z.infer<typeof signUpSchema>;
  const { email: rawEmail, password, name } = data;

  const email = String(rawEmail).trim().toLowerCase();
  if (!email) redirectError("Email is required");

  try {
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) redirectError("An account with this email already exists.");

    const passwordHash = await hash(password, 12);
    await prisma.user.create({
      data: {
        email,
        name: name?.trim() || null,
        passwordHash,
        role: "REQUESTER",
      },
    });
  } catch (e) {
    if (process.env.NODE_ENV === "development") console.error("[signup]", e);
    redirectError("Could not create account. From the ticketing-system folder run: npm run db:migrate");
  }

  redirect("/login?signedup=1");
}
