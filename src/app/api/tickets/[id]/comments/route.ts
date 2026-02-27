import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { addCommentSchema } from "@/lib/validations/ticket";
import { NextResponse } from "next/server";

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { id: ticketId } = await params;
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  const role = session.user.role;
  const canComment =
    role === "ADMIN" ||
    role === "STAFF" ||
    ticket.requesterId === session.user.id ||
    ticket.assigneeId === session.user.id;
  if (!canComment) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = addCommentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid comment" }, { status: 400 });
  }

  await prisma.comment.create({
    data: {
      ticketId,
      authorId: session.user.id,
      body: parsed.data.body,
    },
  });

  return NextResponse.json({ ok: true });
}
