import { prisma } from "../config/prisma.js";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";
import { D, round2 } from "../utils/money.js";

/**
 * The ONLY function that changes a wallet. Must be called inside prisma.$transaction (pass `tx`).
 *  - amount:     money that moves in/out of balance (>= 0). A ledger row is written when amount > 0.
 *  - blockDelta: change to blockedMargin (+ reserve funds for an open order, - release them).
 * Safety layers: (1) never-negative checks here, (2) optimistic locking via `version`,
 * (3) every cash movement becomes an append-only WalletTransaction row.
 */
export async function applyWallet(tx, userId, opts) {
  const {
    direction,
    type,
    amount = 0,
    blockDelta = 0,
    refType,
    refId,
    description,
    idempotencyKey,
  } = opts;
  const wallet = await tx.wallet.findUnique({ where: { userId } });
  if (!wallet) throw AppError.notFound("Wallet not found");

  const amt = round2(amount);
  if (amt.lt(0)) {
  throw AppError.badRequest('Transaction amount cannot be negative');
}

  const newBalance =
    direction === "CREDIT"
      ? wallet.balance.plus(amt)
      : wallet.balance.minus(amt);
  const newBlocked = wallet.blockedMargin.plus(D(blockDelta));

  if (newBlocked.lt(0)) {
    throw AppError.badRequest(
      "Cannot release more margin than currently blocked",
    );
  }
  if (newBalance.lt(0) || newBalance.lt(newBlocked)) {
    throw new AppError(
      400,
      "INSUFFICIENT_FUNDS",
      "Insufficient available funds",
    );
  }

  // Optimistic lock: succeeds only if nobody else changed this wallet since we read it.
  const upd = await tx.wallet.updateMany({
    where: { id: wallet.id, version: wallet.version },
    data: {
      balance: newBalance,
      blockedMargin: newBlocked,
      version: { increment: 1 },
    },
  });
  if (upd.count !== 1)
    throw AppError.conflict("Wallet is busy, please try again");

  if (amt.gt(0)) {
    await tx.walletTransaction.create({
      data: {
        walletId: wallet.id,
        direction,
        type,
        amount: amt,
        balanceAfter: newBalance,
        refType,
        refId,
        description,
        idempotencyKey,
      },
    });
  }
  return { balance: newBalance, blockedMargin: newBlocked };
}

export async function getWallet(userId) {
  const w = await prisma.wallet.findUnique({ where: { userId } });
  if (!w) throw AppError.notFound("Wallet not found");
  return {
    balance: w.balance,
    usedMargin: w.blockedMargin,
    availableMargin: w.balance.minus(w.blockedMargin),
    simulated: true,
  };
}

export async function deposit(userId, amount, idempotencyKey) {
  if (D(amount).gt(env.maxDepositPerTxn)) {
    throw AppError.badRequest(
      `Maximum virtual deposit per transaction is ${env.maxDepositPerTxn}`
    );
  }

  await prisma.$transaction(async (tx) => {
    const wallet = await tx.wallet.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!wallet) throw AppError.notFound('Wallet not found');

    if (idempotencyKey) {
      const dup = await tx.walletTransaction.findUnique({
        where: {
          walletId_idempotencyKey: {
            walletId: wallet.id,
            idempotencyKey,
          },
        },
      });

      if (dup) return;
    }

    await applyWallet(tx, userId, {
      direction: 'CREDIT',
      type: 'DEPOSIT',
      amount,
      description: 'Virtual funds added (simulated)',
      idempotencyKey,
    });

    await tx.transactionHistory.create({
      data: {
        userId,
        kind: 'DEPOSIT',
        title: 'Added virtual funds',
        amount: round2(amount),
      },
    });
  });

  return getWallet(userId);
}

export async function withdraw(userId, amount, idempotencyKey) {
  try {
    await prisma.$transaction(async (tx) => {
      const wallet = await tx.wallet.findUnique({
        where: { userId },
        select: { id: true },
      });

      if (!wallet) throw AppError.notFound('Wallet not found');

      if (idempotencyKey) {
        const dup = await tx.walletTransaction.findUnique({
          where: {
            walletId_idempotencyKey: {
              walletId: wallet.id,
              idempotencyKey,
            },
          },
        });

        if (dup) return;
      }

      await applyWallet(tx, userId, {
        direction: 'DEBIT',
        type: 'WITHDRAWAL',
        amount,
        description: 'Virtual funds withdrawn (simulated)',
        idempotencyKey,
      });

      await tx.transactionHistory.create({
        data: {
          userId,
          kind: 'WITHDRAWAL',
          title: 'Withdrew virtual funds',
          amount: round2(amount),
        },
      });
    });
  } catch (e) {
    if (e.code === 'INSUFFICIENT_FUNDS') {
      throw AppError.badRequest(
        'You can only withdraw your available (unblocked) balance'
      );
    }
    throw e;
  }

  return getWallet(userId);
}

export async function transactions(
  userId,
  { page = 1, limit = 20, type } = {},
) {
  const wallet = await prisma.wallet.findUnique({ where: { userId } });
  const where = { walletId: wallet.id, ...(type ? { type } : {}) };
  const [items, total] = await Promise.all([
    prisma.walletTransaction.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.walletTransaction.count({ where }),
  ]);
  return { items, total, page, limit };
}

export async function statement(userId, { from, to }) {
  const wallet = await prisma.wallet.findUnique({ where: { userId } });
  const where = {
    walletId: wallet.id,
    createdAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) },
  };
  const rows = await prisma.walletTransaction.findMany({
    where,
    orderBy: { createdAt: "asc" },
  });
  const sum = (dir) =>
    rows
      .filter((r) => r.direction === dir)
      .reduce((a, r) => a.plus(r.amount), D(0));
  return {
    rows,
    totalCredit: sum("CREDIT"),
    totalDebit: sum("DEBIT"),
    simulated: true,
  };
}
