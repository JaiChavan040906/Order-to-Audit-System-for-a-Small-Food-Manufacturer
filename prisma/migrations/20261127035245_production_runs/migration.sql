-- CreateEnum
CREATE TYPE "RunStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateTable
CREATE TABLE "ProductionRun" (
    "id" SERIAL NOT NULL,
    "number" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "completedDate" TIMESTAMP(3),
    "bomId" INTEGER NOT NULL,
    "outputItemId" INTEGER NOT NULL,
    "batchesMilli" INTEGER NOT NULL,
    "bomBatchOutputQty" INTEGER NOT NULL,
    "toleranceBp" INTEGER NOT NULL,
    "expectedOutput" INTEGER NOT NULL,
    "actualOutput" INTEGER,
    "materialCostPaisa" INTEGER NOT NULL DEFAULT 0,
    "status" "RunStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "scrapNote" TEXT,
    "notes" TEXT,
    "cancelReason" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancelledById" INTEGER,
    "completedById" INTEGER,
    "createdById" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProductionRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProductionRunLine" (
    "id" SERIAL NOT NULL,
    "runId" INTEGER NOT NULL,
    "materialItemId" INTEGER NOT NULL,
    "qtyPerBatch" INTEGER NOT NULL,
    "plannedQty" INTEGER,
    "actualQty" INTEGER,
    "wastageQty" INTEGER NOT NULL DEFAULT 0,
    "valuePaisa" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ProductionRunLine_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProductionRun_number_key" ON "ProductionRun"("number");

-- CreateIndex
CREATE INDEX "ProductionRun_date_idx" ON "ProductionRun"("date");

-- CreateIndex
CREATE UNIQUE INDEX "ProductionRunLine_runId_materialItemId_key" ON "ProductionRunLine"("runId", "materialItemId");

-- AddForeignKey
ALTER TABLE "ProductionRun" ADD CONSTRAINT "ProductionRun_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES "Bom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionRun" ADD CONSTRAINT "ProductionRun_outputItemId_fkey" FOREIGN KEY ("outputItemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionRun" ADD CONSTRAINT "ProductionRun_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionRun" ADD CONSTRAINT "ProductionRun_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionRun" ADD CONSTRAINT "ProductionRun_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionRunLine" ADD CONSTRAINT "ProductionRunLine_runId_fkey" FOREIGN KEY ("runId") REFERENCES "ProductionRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProductionRunLine" ADD CONSTRAINT "ProductionRunLine_materialItemId_fkey" FOREIGN KEY ("materialItemId") REFERENCES "Item"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
