-- AlterEnum
ALTER TYPE "UserRole" ADD VALUE 'box';

-- AlterTable
ALTER TABLE "boxes" ADD COLUMN "userId" INTEGER,
ADD COLUMN "assignedFluxUrl" TEXT,
ADD COLUMN "scheduledFluxAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "box_logs" (
    "id" SERIAL NOT NULL,
    "boxId" INTEGER NOT NULL,
    "event" TEXT NOT NULL,
    "ipAddress" TEXT,
    "details" TEXT,
    "durationSec" INTEGER NOT NULL DEFAULT 0,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "box_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "boxes_userId_key" ON "boxes"("userId");

-- CreateIndex
CREATE INDEX "box_logs_boxId_idx" ON "box_logs"("boxId");

-- CreateIndex
CREATE INDEX "box_logs_timestamp_idx" ON "box_logs"("timestamp");

-- AddForeignKey
ALTER TABLE "boxes" ADD CONSTRAINT "boxes_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "box_logs" ADD CONSTRAINT "box_logs_boxId_fkey" FOREIGN KEY ("boxId") REFERENCES "boxes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Ajout boxType et fluxLabel pour ciblage par type d'établissement
ALTER TABLE "boxes" ADD COLUMN IF NOT EXISTS "boxType"   TEXT;
ALTER TABLE "boxes" ADD COLUMN IF NOT EXISTS "fluxLabel" TEXT;
CREATE INDEX IF NOT EXISTS "boxes_cityId_boxType_idx" ON "boxes"("cityId", "boxType");
