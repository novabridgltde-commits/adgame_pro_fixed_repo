import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

async function main() {
  const passwordHash = await bcrypt.hash("password123", 10);

  // Admin user
  const admin = await prisma.user.upsert({
    where: { email: "admin@adgame.com" },
    update: {},
    create: {
      email: "admin@adgame.com",
      name: "Admin User",
      passwordHash,
      role: "admin",
      isValidated: true,
    },
  });
  console.log("✓ Admin créé:", admin.email);

  // Partner user
  const partner = await prisma.user.upsert({
    where: { email: "partner@adgame.com" },
    update: {},
    create: {
      email: "partner@adgame.com",
      name: "Partner User",
      passwordHash,
      role: "partner",
      isValidated: true,
    },
  });
  console.log("✓ Partner créé:", partner.email);

  // Regular user
  const user = await prisma.user.upsert({
    where: { email: "user@adgame.com" },
    update: {},
    create: {
      email: "user@adgame.com",
      name: "Regular User",
      passwordHash,
      role: "user",
      isValidated: true,
    },
  });
  console.log("✓ User créé:", user.email);

  // Box user
  const box = await prisma.user.upsert({
    where: { email: "box@adgame.com" },
    update: {},
    create: {
      email: "box@adgame.com",
      name: "Box Device",
      passwordHash,
      role: "box",
      isValidated: true,
    },
  });
  console.log("✓ Box créé:", box.email);

  // Create Partner profile if not exists
  const partnerProfile = await prisma.partner.upsert({
    where: { userId: partner.id },
    update: {},
    create: {
      userId: partner.id,
      businessName: "Test Partner Business",
      businessType: "Retail",
      address: "123 Main St",
      city: "Tunis",
      latitude: 36.8,
      longitude: 10.1,
      category: "Test",
      phone: "+216 12 345 678",
      email: partner.email,
    },
  });
  console.log("✓ Partner profile créé");

  // Create Box profile if not exists
  const boxProfile = await prisma.box.upsert({
    where: { userId: box.id },
    update: {},
    create: {
      userId: box.id,
      serialNumber: "BOX-001-TEST",
      location: "Test Location",
      cityId: 1,
      status: "active",
      lastPing: new Date(),
    },
  });
  console.log("✓ Box profile créé");

  console.log("\n✅ Seed completed!");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
