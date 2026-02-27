import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { redirect } from "next/navigation";
import { CreateTicketForm } from "./create-ticket-form";

export default async function NewTicketPage() {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const locations = await prisma.location.findMany({ orderBy: { name: "asc" } });

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-2xl font-semibold">New ticket</h1>
      <CreateTicketForm locations={locations} userId={session.user.id} />
    </div>
  );
}
