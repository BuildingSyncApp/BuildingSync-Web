-- CreateEnum
CREATE TYPE "IncidentLocationKind" AS ENUM ('unit', 'floor', 'parking', 'common_area', 'exterior', 'other');

-- AlterTable
ALTER TABLE "Incident" ADD COLUMN     "assigneeId" TEXT,
ADD COLUMN     "locationKind" "IncidentLocationKind" NOT NULL DEFAULT 'other',
ADD COLUMN     "personInvolved" TEXT,
ADD COLUMN     "resolutionNote" TEXT,
ADD COLUMN     "resolvedById" TEXT,
ADD COLUMN     "unitId" TEXT;

-- CreateIndex
CREATE INDEX "Incident_assigneeId_idx" ON "Incident"("assigneeId");

-- AddForeignKey
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
