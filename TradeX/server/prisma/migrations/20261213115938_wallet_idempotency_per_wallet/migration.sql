/*
  Warnings:

  - A unique constraint covering the columns `[walletId,idempotencyKey]` on the table `WalletTransaction` will be added. If there are existing duplicate values, this will fail.

*/
-- DropIndex
DROP INDEX "WalletTransaction_idempotencyKey_key";

-- CreateIndex
CREATE UNIQUE INDEX "WalletTransaction_walletId_idempotencyKey_key" ON "WalletTransaction"("walletId", "idempotencyKey");
