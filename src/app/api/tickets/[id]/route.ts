import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { updateTicketStatusSchema } from "@/lib/validations/ticket";
import { NextResponse } from "next/server";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  const ticket = await prisma.ticket.findUnique({ where: { id } });
  if (!ticket) {
    return NextResponse.json({ message: "Not found" }, { status: 404 });
  }

  const role = session.user.role;
  const canUpdate =
    role === "ADMIN" ||
    role === "STAFF" ||
    ticket.assigneeId === session.user.id;
  if (!canUpdate) {
    return NextResponse.json({ message: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = updateTicketStatusSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid status" }, { status: 400 });
  }

  await prisma.ticket.update({
    where: { id },
    data: {
      status: parsed.data.status,
      ...(parsed.data.status === "RESOLVED" && { resolvedAt: new Date() }),
    },
  });

  return NextResponse.json({ ok: true });
}
