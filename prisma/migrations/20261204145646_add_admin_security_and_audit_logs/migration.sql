-- AlterTable
ALTER TABLE "User" ADD COLUMN     "adminFailedAttempts" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "adminLockedUntil" TIMESTAMP(3),
ADD COLUMN     "adminTokenVersion" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "adminTotpEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "adminTotpSecret" TEXT;

-- CreateTable
CREATE TABLE "AdminAuditLog" (
    "id" TEXT NOT NULL,
    "adminId" TEXT,
    "action" TEXT NOT NULL,
    "targetId" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "detail" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdminAuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AdminAuditLog_createdAt_idx" ON "AdminAuditLog"("createdAt");

-- CreateIndex
CREATE INDEX "AdminAuditLog_adminId_createdAt_idx" ON "AdminAuditLog"("adminId", "createdAt");

-- AddForeignKey
ALTER TABLE "AdminAuditLog" ADD CONSTRAINT "AdminAuditLog_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
