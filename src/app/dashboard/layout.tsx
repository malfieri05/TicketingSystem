import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Link from "next/link";
import { signOut } from "@/auth";
import { Button } from "@/components/ui/button";
import { prisma } from "@/lib/db";
import { NotificationBell } from "./notifications/notification-bell";
import { AIAssistant } from "./ai-assistant";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const [unreadCount, notifications] = await Promise.all([
    prisma.notification.count({
      where: { userId: session.user.id, readAt: null },
    }),
    prisma.notification.findMany({
      where: { userId: session.user.id },
      orderBy: { createdAt: "desc" },
      take: 8,
      select: {
        id: true,
        message: true,
        readAt: true,
        createdAt: true,
        ticketId: true,
      },
    }),
  ]);

  return (
    <div className="dark min-h-screen bg-background text-foreground">
      <header className="border-b border-white/10 bg-[#101217]">
        <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center justify-between px-4">
          <Link href="/dashboard" className="text-sm font-semibold tracking-wide text-white/90">
            Riser Fitness • Tickets
          </Link>
          <div className="flex items-center gap-4">
            <NotificationBell notifications={notifications} unreadCount={unreadCount} />
            <span className="text-sm text-white/70">
              {session.user.email} ({session.user.role})
            </span>
            <form
              action={async () => {
                "use server";
                await signOut({ redirectTo: "/login" });
              }}
            >
              <Button type="submit" variant="outline" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1600px] p-4">{children}</main>
      <AIAssistant userRole={session.user.role} />
    </div>
  );
}
