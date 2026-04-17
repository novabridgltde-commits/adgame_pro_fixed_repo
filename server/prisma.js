import pkg from "@prisma/client";
const { PrismaClient } = pkg;

function createStandardClient() {
  return new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["query", "warn", "error"] : ["warn", "error"],
  });
}

const globalForPrisma = globalThis;
const prisma = globalForPrisma.__adgamePrisma ?? createStandardClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.__adgamePrisma = prisma;
}

export { prisma };
export default prisma;
