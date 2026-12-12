-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('CUSTOMER', 'ADMIN');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "company" TEXT,
    "phone" TEXT,
    "location" TEXT,
    "tier" TEXT NOT NULL DEFAULT 'Worknoon Standard',
    "defaultPayoutMethod" TEXT NOT NULL DEFAULT 'Original Payment Method',
    "backupPayoutMethod" TEXT NOT NULL DEFAULT 'Worknoon Wallet Credit (Instant)',
    "role" "UserRole" NOT NULL DEFAULT 'CUSTOMER',
    "isDemoAccount" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");
