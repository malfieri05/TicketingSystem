import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PriorityBadge } from "@/components/tickets/priority-badge";
import { StatusBadge } from "@/components/tickets/status-badge";
import { TypeBadge } from "@/components/tickets/type-badge";
import { TicketActions } from "./ticket-actions";
import { TicketWorkflow } from "./ticket-workflow";
import { BubbleStepper } from "./bubble-stepper";
import { CommentsList } from "./comments-list";
import { AddCommentForm } from "./add-comment-form";

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { id } = await params;

  const ticket = await prisma.ticket.findUnique({
    where: { id },
    include: {
      requester: { select: { id: true, name: true, email: true } },
      assignee: { select: { id: true, name: true, email: true } },
      location: { select: { id: true, name: true, slug: true } },
      steps: {
        orderBy: { stepOrder: "asc" },
        include: {
          assignee: { select: { id: true, name: true, email: true } },
          completedBy: { select: { name: true, email: true } },
        },
      },
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true, email: true } } },
      },
    },
  });

  if (!ticket) notFound();

  const role = session.user.role;
  const isStepAssignee = ticket.steps.some((s) => s.assigneeId === session.user.id);
  const canView =
    role === "ADMIN" ||
    role === "STAFF" ||
    ticket.requesterId === session.user.id ||
    ticket.assigneeId === session.user.id ||
    isStepAssignee;
  if (!canView) {
    redirect("/dashboard");
  }

  const canAssign = role === "ADMIN" || role === "STAFF";
  const canUpdateStatus = role === "ADMIN" || role === "STAFF" || ticket.assigneeId === session.user.id;

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button variant="ghost" size="sm" asChild>
          <Link href="/dashboard">← Back</Link>
        </Button>
      </div>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div className="space-y-1">
            <CardTitle className="text-xl">{ticket.title}</CardTitle>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <TypeBadge type={ticket.type} />
              <StatusBadge status={ticket.status} />
              <PriorityBadge priority={ticket.priority} />
              {ticket.location && <span>• {ticket.location.name}</span>}
            </div>
            <p className="text-sm text-muted-foreground">
              By {ticket.requester.name ?? ticket.requester.email}
              {ticket.assignee && (
                <> • Assigned to {ticket.assignee.name ?? ticket.assignee.email}</>
              )}
            </p>
          </div>
          {(canAssign || canUpdateStatus) && (
            <TicketActions
              ticketId={ticket.id}
              currentStatus={ticket.status}
              assigneeId={ticket.assigneeId}
              canAssign={canAssign}
            />
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="whitespace-pre-wrap text-sm">{ticket.description}</p>
          <p className="text-xs text-muted-foreground">
            Created {ticket.createdAt.toLocaleDateString()} • Updated{" "}
            {ticket.updatedAt.toLocaleDateString()}
          </p>
        </CardContent>
      </Card>

      {ticket.steps.length > 0 && (
        <Card>
          <CardHeader>
            <div className="flex flex-col gap-4">
              <div className="flex items-center justify-between gap-4">
                <CardTitle>Subtasks by department</CardTitle>
                <span className="text-sm font-medium text-muted-foreground">
                  {ticket.steps.filter((s) => s.status === "DONE").length} of {ticket.steps.length} complete
                </span>
              </div>
              <BubbleStepper steps={ticket.steps} />
            </div>
          </CardHeader>
          <CardContent className="pt-2">
            <TicketWorkflow
              steps={ticket.steps}
              ticketId={ticket.id}
              ticketType={ticket.type}
              currentUserId={session.user.id}
              canComplete={
                canAssign ||
                ticket.steps.some((s) => s.status === "IN_PROGRESS" && s.assigneeId === session.user.id)
              }
              canAssign={canAssign}
            />
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Comments</CardTitle>
          <p className="text-sm text-muted-foreground">
            Add updates or notes for everyone on this ticket.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <CommentsList comments={ticket.comments} />
          <AddCommentForm ticketId={ticket.id} />
        </CardContent>
      </Card>
    </div>
  );
}
