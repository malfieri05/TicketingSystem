"use server";

import { redirect } from "next/navigation";
import { CredentialsSignin } from "next-auth";
import { signIn } from "@/auth";

export async function loginAction(formData: FormData) {
  try {
    await signIn("credentials", {
      email: formData.get("email") as string,
      password: formData.get("password") as string,
      redirectTo: "/dashboard",
    });
  } catch (e) {
    // signIn throws on failure in server actions. Redirect so user sees friendly message, not overlay.
    if (e instanceof CredentialsSignin) {
      redirect("/login?error=CredentialsSignin");
    }
    if (e instanceof Error && "type" in e && (e as { type?: string }).type === "CredentialsSignin") {
      redirect("/login?error=CredentialsSignin");
    }
    if (process.env.NODE_ENV === "development") console.error("[login]", e);
    redirect("/login?error=CredentialsSignin");
  }
}
