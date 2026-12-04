-- CreateTable
CREATE TABLE "PaymentSetting" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "bankEnabled" BOOLEAN NOT NULL DEFAULT false,
    "bankName" TEXT NOT NULL DEFAULT '',
    "bankAccountNumber" TEXT NOT NULL DEFAULT '',
    "bankAccountHolder" TEXT NOT NULL DEFAULT '',
    "qrisEnabled" BOOLEAN NOT NULL DEFAULT false,
    "qrisLabel" TEXT NOT NULL DEFAULT 'QRIS',
    "qrisMerchantName" TEXT NOT NULL DEFAULT '',
    "qrisImageUrl" TEXT NOT NULL DEFAULT '',
    "ewalletEnabled" BOOLEAN NOT NULL DEFAULT false,
    "ewalletName" TEXT NOT NULL DEFAULT '',
    "ewalletNumber" TEXT NOT NULL DEFAULT '',
    "ewalletAccountHolder" TEXT NOT NULL DEFAULT '',
    "updatedBy" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PaymentSetting_pkey" PRIMARY KEY ("id")
);
