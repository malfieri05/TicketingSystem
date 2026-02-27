import Link from "next/link";
import { Button } from "@/components/ui/button";
import { markAllNotificationsRead, markNotificationRead } from "./actions";

type NotificationItem = {
  id: string;
  message: string;
  readAt: Date | null;
  createdAt: Date;
  ticketId: string;
};

export function NotificationBell({
  notifications,
  unreadCount,
}: {
  notifications: NotificationItem[];
  unreadCount: number;
}) {
  return (
    <details className="group relative">
      <summary className="list-none">
        <button
          type="button"
          className="relative inline-flex size-9 items-center justify-center rounded-md border border-white/20 bg-white/5 text-white/90 transition hover:bg-white/10"
          aria-label="Open notifications"
        >
          <span aria-hidden>🔔</span>
          {unreadCount > 0 && (
            <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-semibold text-emerald-950">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>
      </summary>

      <div className="absolute right-0 z-30 mt-2 w-[360px] rounded-xl border border-white/10 bg-[#141821] p-2 shadow-2xl">
        <div className="mb-2 flex items-center justify-between px-1">
          <p className="text-sm font-semibold text-white">Notifications</p>
          <div className="flex items-center gap-2">
            <form action={markAllNotificationsRead}>
              <Button type="submit" size="sm" variant="outline" className="h-7 text-xs">
                Mark all read
              </Button>
            </form>
            <Link href="/dashboard/notifications" className="text-xs text-white/70 hover:text-white">
              View all
            </Link>
          </div>
        </div>

        <div className="max-h-[420px] space-y-1 overflow-auto pr-1">
          {notifications.length === 0 ? (
            <p className="rounded-md px-2 py-6 text-center text-sm text-white/60">No notifications yet.</p>
          ) : (
            notifications.map((notification) => (
              <div
                key={notification.id}
                className={`rounded-lg border px-2 py-2 ${notification.readAt ? "border-white/5 bg-white/[0.02]" : "border-emerald-500/30 bg-emerald-500/10"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={`/dashboard/tickets/${notification.ticketId}`}
                    className="text-sm leading-5 text-white/90 hover:underline"
                  >
                    {notification.message}
                  </Link>
                  {!notification.readAt && (
                    <form action={markNotificationRead.bind(null, notification.id)}>
                      <Button type="submit" size="sm" variant="ghost" className="h-6 px-2 text-xs text-white/70">
                        Read
                      </Button>
                    </form>
                  )}
                </div>
                <p className="mt-1 text-xs text-white/50">
                  {notification.createdAt.toLocaleString()}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </details>
  );
}
