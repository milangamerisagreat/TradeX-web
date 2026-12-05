import { prisma } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { shape } from './stock.js';

const itemInclude = { stock: { include: { exchange: true, sector: true } } };
const shapeList = (w) => ({ ...w, items: w.items.map((i) => ({ id: i.id, isFavorite: i.isFavorite, sortOrder: i.sortOrder, addedAt: i.addedAt, stock: shape(i.stock) })) });

// Ownership check used by every mutation: a user can only touch their own watchlists.
async function own(userId, id) {
  const w = await prisma.watchlist.findFirst({ where: { id, userId } });
  if (!w) throw AppError.notFound('Watchlist not found');
  return w;
}

export async function listWatchlists(userId) {
  let lists = await prisma.watchlist.findMany({ where: { userId }, orderBy: { createdAt: 'asc' }, include: { items: { orderBy: { sortOrder: 'asc' }, include: itemInclude } } });
  if (!lists.length) {
    const w = await prisma.watchlist.create({ data: { userId, name: 'My Watchlist' }, include: { items: { include: itemInclude } } });
    lists = [w];
  }
  return lists.map(shapeList);
}

export const createWatchlist = (userId, name) => prisma.watchlist.create({ data: { userId, name }, include: { items: true } });

export async function renameWatchlist(userId, id, name) {
  await own(userId, id);
  return prisma.watchlist.update({ where: { id }, data: { name } });
}

export async function deleteWatchlist(userId, id) {
  await own(userId, id);
  await prisma.watchlist.delete({ where: { id } });
}

export async function addItem(userId, watchlistId, stockId) {
  await own(userId, watchlistId);
  const stock = await prisma.stock.findUnique({ where: { id: stockId } });
  if (!stock) throw AppError.notFound('Stock not found');
  const count = await prisma.watchlistItem.count({ where: { watchlistId } });
  return prisma.watchlistItem.create({ data: { watchlistId, stockId, sortOrder: count } }); // unique constraint -> 409 if duplicate
}

export async function removeItem(userId, watchlistId, stockId) {
  await own(userId, watchlistId);
  const r = await prisma.watchlistItem.deleteMany({ where: { watchlistId, stockId } });
  if (!r.count) throw AppError.notFound('Stock is not in this watchlist');
}

async function ownItem(userId, itemId) {
  const item = await prisma.watchlistItem.findFirst({ where: { id: itemId, watchlist: { userId } } });
  if (!item) throw AppError.notFound('Watchlist item not found');
  return item;
}

export async function moveItem(userId, itemId, targetWatchlistId) {
  await ownItem(userId, itemId);
  await own(userId, targetWatchlistId);
  return prisma.watchlistItem.update({ where: { id: itemId }, data: { watchlistId: targetWatchlistId } });
}

export async function toggleFavorite(userId, itemId) {
  const item = await ownItem(userId, itemId);
  return prisma.watchlistItem.update({ where: { id: itemId }, data: { isFavorite: !item.isFavorite } });
}
