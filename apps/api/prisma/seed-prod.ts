import { PrismaClient, UserRole } from "@prisma/client";
import bcrypt from "bcryptjs";
import { loadEnv } from "../src/config/load-env.js";

loadEnv();

const prisma = new PrismaClient();

async function seedAdmin() {
  const ADMIN_EMAIL = "admin@al-ahmadi.com";
  const ADMIN_PASSWORD = "AdminPass123!";

  const existingUser = await prisma.user.findUnique({
    where: { email: ADMIN_EMAIL },
    select: { role: true },
  });

  if (existingUser) {
    if (existingUser.role !== UserRole.ADMIN) {
      throw new Error("The configured admin email already belongs to a non-admin user; no role was changed.");
    }
    console.info("The configured admin account already exists; no changes were made.");
    return;
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  await prisma.user.create({
    data: {
      email: ADMIN_EMAIL,
      passwordHash,
      role: UserRole.ADMIN,
      emailVerifiedAt: new Date(),
    },
  });

  console.info("The initial admin account was created.");
}

seedAdmin()
  .catch((error: unknown) => {
    console.error("Admin seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });