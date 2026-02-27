import { PrismaClient } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { hash } from "bcryptjs";

const adapter = new PrismaBetterSqlite3({ url: "file:./prisma/dev.db" });
const prisma = new PrismaClient({ adapter });

async function main() {
  const passwordHash = await hash("admin123", 12);

  const admin = await prisma.user.upsert({
    where: { email: "admin@clubpilates.com" },
    update: {},
    create: {
      email: "admin@clubpilates.com",
      name: "Admin",
      passwordHash,
      role: "ADMIN",
    },
  });

  const staff = await prisma.user.upsert({
    where: { email: "staff@clubpilates.com" },
    update: {},
    create: {
      email: "staff@clubpilates.com",
      name: "Staff User",
      passwordHash: await hash("staff123", 12),
      role: "STAFF",
    },
  });

  const loc1 = await prisma.location.upsert({
    where: { slug: "downtown" },
    update: {},
    create: { name: "Downtown Studio", slug: "downtown" },
  });

  const loc2 = await prisma.location.upsert({
    where: { slug: "midtown" },
    update: {},
    create: { name: "Midtown Studio", slug: "midtown" },
  });

  const requester = await prisma.user.upsert({
    where: { email: "manager@clubpilates.com" },
    update: {},
    create: {
      email: "manager@clubpilates.com",
      name: "Studio Manager",
      passwordHash: await hash("manager123", 12),
      role: "REQUESTER",
      locationId: loc1.id,
    },
  });

  console.log("Seed complete:", {
    admin: admin.email,
    staff: staff.email,
    requester: requester.email,
    locations: [loc1.slug, loc2.slug],
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch((e) => {
    console.error(e);
    prisma.$disconnect();
    process.exit(1);
  });
