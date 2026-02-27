import { auth } from "@/auth";
import { undoAddComment, undoCreateTicket, type ActionContext } from "@/lib/chat-actions";
import { prisma } from "@/lib/db";
import { z } from "zod";

const UndoSchema = z.object({ undoToken: z.string().min(1) });

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = UndoSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json({ error: "Invalid request" }, { status: 400 });
  }

  const pending = await prisma.pendingUndo.findUnique({
    where: { id: parsed.data.undoToken },
  });
  if (!pending || pending.userId !== session.user.id) {
    return Response.json({ error: "Nothing to undo or already undone" }, { status: 404 });
  }

  const ctx: ActionContext = {
    userId: session.user.id,
    role: session.user.role ?? "REQUESTER",
    prisma,
  };

  try {
    if (pending.actionType === "create_ticket") {
      await undoCreateTicket(ctx, pending.resourceId);
    } else if (pending.actionType === "add_comment") {
      await undoAddComment(ctx, pending.resourceId);
    } else {
      return Response.json({ error: "Unknown action type" }, { status: 400 });
    }
    await prisma.pendingUndo.delete({ where: { id: pending.id } });
    return Response.json({ success: true, answer: "Undone." });
  } catch (err) {
    return Response.json({ error: "Undo failed" }, { status: 400 });
  }
}
