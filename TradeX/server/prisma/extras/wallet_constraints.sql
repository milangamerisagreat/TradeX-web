-- Database-level safety net for the wallet (Prisma schema cannot express CHECK constraints).
-- Run ONCE after your first migration:
--   npx prisma db execute --file prisma/extras/wallet_constraints.sql --schema prisma/schema.prisma
ALTER TABLE "Wallet" ADD CONSTRAINT wallet_balance_non_negative CHECK ("balance" >= 0);
ALTER TABLE "Wallet" ADD CONSTRAINT wallet_blocked_non_negative CHECK ("blockedMargin" >= 0);
ALTER TABLE "Wallet" ADD CONSTRAINT wallet_blocked_lte_balance CHECK ("blockedMargin" <= "balance");
