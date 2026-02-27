import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { StatusBadge } from "@/components/tickets/status-badge";
import { PriorityBadge } from "@/components/tickets/priority-badge";
import { cn } from "@/lib/utils";

function formatLabel(value: string) {
  return value
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

type DashboardSearchParams = Promise<{ list?: string }>;

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: DashboardSearchParams;
}) {
  const session = await auth();
  if (!session?.user) return null;
  const { list } = await searchParams;

  const role = session.user.role;
  const userId = session.user.id;

  const isAdmin = role === "ADMIN";
  const isStaff = role === "STAFF";

  type TicketForRow = {
    id: string;
    title: string;
    type: string;
    priority: string;
    status: string;
    createdAt: Date;
    location: { name: string; slug?: string } | null;
    requester?: { name: string | null; email: string } | null;
    assignee?: { name: string | null; email: string } | null;
    steps?: { status: string; stepName: string; stepOrder: number }[];
  };

  // My tasks: tickets where a step is assigned to me and IN_PROGRESS
  let myTaskTickets: TicketForRow[] = [];
  try {
    const myTaskSteps = await prisma.ticketStep.findMany({
      where: { assigneeId: userId, status: "IN_PROGRESS" },
      include: {
        ticket: {
          include: {
            requester: { select: { name: true, email: true } },
            assignee: { select: { name: true, email: true } },
            location: { select: { name: true } },
            steps: { orderBy: { stepOrder: "asc" } },
          },
        },
      },
    });
    myTaskTickets = Array.from(
      new Map(myTaskSteps.map((s) => [s.ticket.id, s.ticket])).values()
    ) as TicketForRow[];
  } catch {
    // Prisma client may be stale. Run: npx prisma generate, then restart dev server.
  }

  // Visibility: admin sees all; staff sees all; requester sees own
  const whereActive =
    isAdmin || isStaff
      ? { status: { not: "RESOLVED" as const } }
      : { requesterId: userId, status: { not: "RESOLVED" as const } };
  const whereCompleted =
    isAdmin || isStaff ? { status: "RESOLVED" as const } : { requesterId: userId, status: "RESOLVED" as const };

  const [activeTickets, completedTickets] = await Promise.all([
    prisma.ticket.findMany({
      where: whereActive,
      take: 30,
      orderBy: { updatedAt: "desc" },
      include: {
        requester: { select: { name: true, email: true } },
        assignee: { select: { name: true, email: true } },
        location: { select: { name: true, slug: true } },
        steps: { orderBy: { stepOrder: "asc" } },
      },
    }),
    prisma.ticket.findMany({
      where: whereCompleted,
      take: 20,
      orderBy: { resolvedAt: "desc" },
      include: {
        requester: { select: { name: true, email: true } },
        location: { select: { name: true, slug: true } },
        steps: { orderBy: { stepOrder: "asc" } },
      },
    }),
  ]);

  const typeCounts = await prisma.ticket.groupBy({
    by: ["type"],
    where: whereActive,
    _count: { _all: true },
  });

  const selectedList = list ?? "all-active";
  const typeListIds = typeCounts.map((item) => `type:${item.type}`);
  const validListIds = new Set([
    "all-active",
    "completed",
    "my-tasks",
    ...typeListIds,
  ]);
  const effectiveList = validListIds.has(selectedList) ? selectedList : "all-active";

  const listItems = [
    {
      id: "all-active",
      label: "All Active",
      href: "/dashboard?list=all-active",
      count: activeTickets.length,
      group: "core" as const,
    },
    {
      id: "my-tasks",
      label: "My Tasks",
      href: "/dashboard?list=my-tasks",
      count: myTaskTickets.length,
      hidden: !(isAdmin || isStaff),
      group: "core" as const,
    },
    {
      id: "completed",
      label: "Completed",
      href: "/dashboard?list=completed",
      count: completedTickets.length,
      group: "core" as const,
    },
    ...typeCounts.map((item) => ({
      id: `type:${item.type}`,
      label: formatLabel(item.type),
      href: `/dashboard?list=type:${item.type}`,
      count: item._count._all,
      group: "type" as const,
    })),
  ].filter((item) => !("hidden" in item && item.hidden));

  let viewTitle = "Active tickets";
  let viewDescription = "Clean, focused view of active company work.";
  let ticketsForView = activeTickets as TicketForRow[];

  if (effectiveList === "completed") {
    viewTitle = "Completed tickets";
    viewDescription = "Recently resolved and closed tickets.";
    ticketsForView = completedTickets as TicketForRow[];
  } else if (effectiveList === "my-tasks") {
    viewTitle = "My tasks";
    viewDescription = "Steps currently waiting on you.";
    ticketsForView = myTaskTickets as TicketForRow[];
  } else if (effectiveList.startsWith("type:")) {
    const selectedType = effectiveList.replace("type:", "");
    viewTitle = formatLabel(selectedType);
    viewDescription = "Filtered by ticket type.";
    ticketsForView = activeTickets.filter((ticket) => ticket.type === selectedType) as TicketForRow[];
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="h-fit rounded-xl border bg-card/70 p-3 lg:sticky lg:top-4">
        <div className="space-y-3">
          <Button className="w-full justify-start" asChild>
            <Link href="/dashboard/tickets/new">+ Quick add</Link>
          </Button>
          <div>
            <p className="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Task Lists
            </p>
            <ul className="mt-2 space-y-1">
              {listItems
                .filter((item) => item.group === "core")
                .map((item) => (
                  <li key={item.id}>
                    <Link
                      href={item.href}
                      className={cn(
                        "flex items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent",
                        effectiveList === item.id && "bg-accent text-accent-foreground"
                      )}
                    >
                      <span>{item.label}</span>
                      <span className="text-xs text-muted-foreground">{item.count}</span>
                    </Link>
                  </li>
                ))}
            </ul>
          </div>
          {listItems.some((item) => item.group === "type") && (
            <div>
              <p className="px-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                By Type
              </p>
              <ul className="mt-2 space-y-1">
                {listItems
                  .filter((item) => item.group === "type")
                  .map((item) => (
                    <li key={item.id}>
                      <Link
                        href={item.href}
                        className={cn(
                          "flex items-center justify-between rounded-md px-2 py-1.5 text-sm transition-colors hover:bg-accent",
                          effectiveList === item.id && "bg-accent text-accent-foreground"
                        )}
                      >
                        <span className="truncate">{item.label}</span>
                        <span className="text-xs text-muted-foreground">{item.count}</span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          )}
        </div>
      </aside>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold">{viewTitle}</h1>
            <p className="text-sm text-muted-foreground">{viewDescription}</p>
          </div>
          <span className="rounded-md border px-2 py-1 text-xs text-muted-foreground">
            {ticketsForView.length} items
          </span>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Table</CardTitle>
            <CardDescription>
              Tickets come in and stack here. Open any ticket to see subtasks by department and leave comments.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {ticketsForView.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                No tickets in this list yet. New tickets will stack here as they come in.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[860px] text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr className="border-b">
                      <th className="px-2 py-2 font-medium">Task Name</th>
                      <th className="px-2 py-2 font-medium">Date Created</th>
                      <th className="px-2 py-2 font-medium">Workflow</th>
                      <th className="px-2 py-2 font-medium">Status</th>
                      <th className="px-2 py-2 font-medium">Assignee</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ticketsForView.map((ticket) => {
                      const steps = ticket.steps ?? [];
                      const currentStep =
                        steps.find((step) => step.status === "IN_PROGRESS") ??
                        steps.find((step) => step.status === "PENDING") ??
                        null;
                      const doneSteps = steps.filter((step) => step.status === "DONE").length;
                      const totalSteps = steps.length;

                      return (
                        <tr key={ticket.id} className="border-b last:border-0">
                          <td className="px-2 py-3 align-top">
                            <Link
                              href={`/dashboard/tickets/${ticket.id}`}
                              className="font-medium hover:underline"
                            >
                              {ticket.title}
                            </Link>
                            <div className="mt-1 text-xs text-muted-foreground">
                              {formatLabel(ticket.type)}
                              {ticket.location && ` • ${ticket.location.name}`}
                              {ticket.requester &&
                                ` • By ${ticket.requester.name ?? ticket.requester.email}`}
                            </div>
                          </td>
                          <td className="px-2 py-3 align-top text-muted-foreground">
                            {ticket.createdAt.toLocaleDateString()}
                          </td>
                          <td className="px-2 py-3 align-top">
                            {totalSteps > 0 ? (
                              <div className="space-y-1">
                                <p className="text-xs text-muted-foreground">
                                  {doneSteps}/{totalSteps} complete
                                  {currentStep ? ` • ${currentStep.stepName}` : ""}
                                </p>
                                <div className="flex items-center gap-1">
                                  {steps.slice(0, 8).map((step, index) => {
                                    const isDone = step.status === "DONE";
                                    const isCurrent = step.status === "IN_PROGRESS";
                                    return (
                                      <span
                                        key={step.stepOrder}
                                        className={cn(
                                          "inline-block size-2.5 rounded-full",
                                          isDone && "bg-emerald-500",
                                          isCurrent && "bg-amber-500",
                                          !isDone && !isCurrent && "bg-muted-foreground/30"
                                        )}
                                        title={`${index + 1}. ${step.stepName}`}
                                      />
                                    );
                                  })}
                                  {steps.length > 8 && (
                                    <span className="text-[10px] text-muted-foreground">
                                      +{steps.length - 8}
                                    </span>
                                  )}
                                </div>
                              </div>
                            ) : (
                              <span className="text-xs text-muted-foreground">No workflow</span>
                            )}
                          </td>
                          <td className="px-2 py-3 align-top">
                            <div className="flex items-center gap-2">
                              <StatusBadge status={ticket.status} />
                              <PriorityBadge priority={ticket.priority} />
                            </div>
                          </td>
                          <td className="px-2 py-3 align-top text-muted-foreground">
                            {ticket.assignee
                              ? ticket.assignee.name ?? ticket.assignee.email
                              : "Unassigned"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
