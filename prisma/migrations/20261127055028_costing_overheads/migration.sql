-- CreateEnum
CREATE TYPE "OverheadKind" AS ENUM ('LABOUR', 'POWER_FUEL', 'PACKING', 'OTHER');

-- CreateTable
CREATE TABLE "RunOverhead" (
    "id" SERIAL NOT NULL,
    "runId" INTEGER NOT NULL,
    "kind" "OverheadKind" NOT NULL,
    "description" TEXT,
    "amountPaisa" INTEGER NOT NULL,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RunOverhead_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MonthlyOverhead" (
    "id" SERIAL NOT NULL,
    "month" TEXT NOT NULL,
    "kind" "OverheadKind" NOT NULL,
    "description" TEXT NOT NULL,
    "amountPaisa" INTEGER NOT NULL,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MonthlyOverhead_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MonthlyOverhead_month_idx" ON "MonthlyOverhead"("month");

-- AddForeignKey
ALTER TABLE "RunOverhead" ADD CONSTRAINT "RunOverhead_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ProductionRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RunOverhead" ADD CONSTRAINT "RunOverhead_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MonthlyOverhead" ADD CONSTRAINT "MonthlyOverhead_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
