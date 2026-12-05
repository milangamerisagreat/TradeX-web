import { prisma } from '../config/prisma.js';
import { env, isPlaceholder } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

// NOTE: the app never invents news. Articles come only from (a) the external news API below, using
// the publisher name that API returns, or (b) an admin typing them in. With neither, the list is empty.

export async function listNews({ q, category, page = 1, limit = 12 } = {}) {
  const where = {
    ...(category ? { category } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: 'insensitive' } }, { summary: { contains: q, mode: 'insensitive' } }] } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.news.findMany({ where, orderBy: { publishedAt: 'desc' }, skip: (page - 1) * limit, take: limit }),
    prisma.news.count({ where }),
  ]);
  return { items, total, page, limit };
}

export async function getNews(id) {
  const n = await prisma.news.findUnique({ where: { id } });
  if (!n) throw AppError.notFound('Article not found');
  return n;
}

export async function toggleBookmark(userId, newsId) {
  await getNews(newsId);
  const existing = await prisma.newsBookmark.findUnique({ where: { userId_newsId: { userId, newsId } } });
  if (existing) { await prisma.newsBookmark.delete({ where: { id: existing.id } }); return { bookmarked: false }; }
  await prisma.newsBookmark.create({ data: { userId, newsId } });
  return { bookmarked: true };
}

export async function listBookmarks(userId) {
  const rows = await prisma.newsBookmark.findMany({ where: { userId }, include: { news: true }, orderBy: { id: 'desc' } });
  return rows.map((r) => r.news);
}

export const createNews = (data) => prisma.news.create({ data: { ...data, publishedAt: data.publishedAt ?? new Date() } });
export const deleteNews = (id) => prisma.news.delete({ where: { id } });

// Pulls headlines from a news API. NEWS_API_KEY is a placeholder in .env.example.
// Check the provider's current plan/terms (some free plans restrict commercial or production use).
export async function syncFromApi() {
  if (isPlaceholder(env.newsApiKey)) throw AppError.badRequest('NEWS_API_KEY is not configured in server/.env');
  const url = `${env.newsBaseUrl}/everything?q=${encodeURIComponent('NSE OR Sensex OR Nifty OR "Indian stock market"')}&language=en&sortBy=publishedAt&pageSize=30&apiKey=${env.newsApiKey}`;
  const res = await fetch(url);
  if (res.status === 429) throw AppError.badRequest('News API rate limit reached, try later');
  if (!res.ok) throw AppError.badRequest(`News API responded with ${res.status}`);
  const json = await res.json();
  let added = 0;
  for (const a of json.articles ?? []) {
    if (!a.title || !a.url) continue;
    try {
      await prisma.news.create({
        data: { title: a.title, summary: a.description ?? null, url: a.url, source: a.source?.name ?? 'Unknown source', category: 'MARKET', publishedAt: new Date(a.publishedAt), externalId: a.url },
      });
      added += 1;
    } catch (e) { if (e.code !== 'P2002') throw e; } // skip duplicates
  }
  return { added };
}
