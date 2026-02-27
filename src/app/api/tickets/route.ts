import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { getStepsForType } from "@/lib/workflows";
import { createTicketSchema } from "@/lib/validations/ticket";
import { NextResponse } from "next/server";
import type { TicketType } from "@prisma/client";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json();
  const parsed = createTicketSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { message: parsed.error.flatten().formErrors[0] ?? "Validation failed" },
      { status: 400 }
    );
  }

  const type = parsed.data.type as TicketType;
  const stepDefs = getStepsForType(type);
  const stepsCreate = stepDefs.map((s, i) => ({
    stepOrder: i + 1,
    stepName: s.name,
    status: i === 0 ? ("IN_PROGRESS" as const) : ("PENDING" as const),
  }));

  const ticket = await prisma.ticket.create({
    data: {
      type: parsed.data.type,
      title: parsed.data.title,
      description: parsed.data.description,
      priority: parsed.data.priority,
      locationId: parsed.data.locationId ?? null,
      requesterId: session.user.id,
      status: "IN_PROGRESS",
      steps: {
        create: stepsCreate,
      },
    },
  });

  return NextResponse.json({ id: ticket.id });
}
