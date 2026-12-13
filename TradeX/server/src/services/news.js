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
  if (isPlaceholder(env.newsApiKey)) {
    throw AppError.badRequest(
      'NEWS_API_KEY is not configured in server/.env'
    );
  }

  const url = new URL(`${env.newsBaseUrl}/everything`);

  url.searchParams.set(
    'q',
    'NSE OR Sensex OR Nifty OR "Indian stock market"'
  );
  url.searchParams.set('language', 'en');
  url.searchParams.set('sortBy', 'publishedAt');
  url.searchParams.set('pageSize', '30');

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);

  let json;

  try {
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        'X-Api-Key': env.newsApiKey,
        Accept: 'application/json',
      },
      signal: controller.signal,
    });

    if (res.status === 429) {
      throw AppError.badRequest('News API rate limit reached, try later');
    }

    if (!res.ok) {
      throw AppError.badRequest(`News API responded with ${res.status}`);
    }

    json = await res.json();
  } catch (error) {
    if (error.name === 'AbortError') {
      throw AppError.badRequest('News API request timed out');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }

  if (json.status !== 'ok' || !Array.isArray(json.articles)) {
    throw AppError.badRequest('Invalid response received from News API');
  }

  const articles = json.articles
    .filter((a) => a.title && a.url && !a.title.includes('[Removed]'))
    .map((a) => ({
      title: a.title,
      summary: a.description ?? null,
      url: a.url,
      source: a.source?.name ?? 'Unknown source',
      category: 'MARKET',
      publishedAt: a.publishedAt ? new Date(a.publishedAt) : new Date(),
      externalId: a.url,
    }));

  if (!articles.length) {
    return { added: 0, fetched: 0 };
  }

  const result = await prisma.news.createMany({
    data: articles,
    skipDuplicates: true,
  });

  return {
    added: result.count,
    fetched: articles.length,
  };
}
