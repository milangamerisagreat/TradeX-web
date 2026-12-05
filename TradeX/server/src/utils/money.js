import { Prisma } from '@prisma/client';

// All money math uses Decimal (arbitrary precision) so 0.1 + 0.2 === 0.3, unlike JS numbers.
export const D = (v) => new Prisma.Decimal(v ?? 0);
export const round2 = (v) => D(v).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
export const ZERO = D(0);
