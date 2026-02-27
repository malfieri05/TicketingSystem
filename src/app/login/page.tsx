import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; signedup?: string }>;
}) {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  const { error, signedup } = await searchParams;
  return (
    <div className="flex min-h-screen items-center justify-center bg-muted/30 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle>Riser Fitness</CardTitle>
          <CardDescription>Internal ticketing — sign in</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {signedup === "1" && (
            <p className="text-sm text-green-600 dark:text-green-400">Account created. Sign in below.</p>
          )}
          <LoginForm error={error} />
          <p className="text-center text-sm text-muted-foreground">
            No account?{" "}
            <Button variant="link" className="h-auto p-0" asChild>
              <Link href="/signup">Create one</Link>
            </Button>
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
