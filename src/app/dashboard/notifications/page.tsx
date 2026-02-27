import Link from "next/link";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { markAllNotificationsRead, markNotificationRead } from "./actions";

export default async function NotificationsPage() {
  const session = await auth();
  if (!session?.user?.id) return null;

  const notifications = await prisma.notification.findMany({
    where: { userId: session.user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      message: true,
      readAt: true,
      createdAt: true,
      ticketId: true,
    },
  });

  const unreadCount = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Notifications</h1>
          <p className="text-sm text-muted-foreground">
            {unreadCount} unread
          </p>
        </div>
        <div className="flex items-center gap-2">
          <form action={markAllNotificationsRead}>
            <Button type="submit" variant="outline">
              Mark all read
            </Button>
          </form>
          <Button asChild>
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Latest activity</CardTitle>
        </CardHeader>
        <CardContent>
          {notifications.length === 0 ? (
            <p className="text-sm text-muted-foreground">No notifications yet.</p>
          ) : (
            <ul className="space-y-2">
              {notifications.map((notification) => (
                <li
                  key={notification.id}
                  className={`rounded-lg border p-3 ${notification.readAt ? "bg-background" : "bg-emerald-500/5 border-emerald-500/30"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <Link
                        href={`/dashboard/tickets/${notification.ticketId}`}
                        className="text-sm hover:underline"
                      >
                        {notification.message}
                      </Link>
                      <p className="text-xs text-muted-foreground">
                        {notification.createdAt.toLocaleString()}
                      </p>
                    </div>
                    {!notification.readAt && (
                      <form action={markNotificationRead.bind(null, notification.id)}>
                        <Button type="submit" size="sm" variant="outline">
                          Mark read
                        </Button>
                      </form>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
