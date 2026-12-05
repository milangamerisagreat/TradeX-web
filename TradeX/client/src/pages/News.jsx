import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Bookmark, ExternalLink, Newspaper } from 'lucide-react';
import { api, errMsg } from '../services/api.js';
import { toast } from '../redux/store.js';
import { useApi } from '../hooks/useApi.js';
import { Async, Badge, Button, Card, EmptyState, Pagination, Tabs } from '../components/ui.jsx';
import { dateTime } from '../utils/format.js';

const CATS = [{ value: '', label: 'All' }, { value: 'MARKET', label: 'Market' }, { value: 'COMPANY', label: 'Company' }, { value: 'ECONOMY', label: 'Economy' }, { value: 'IPO', label: 'IPO' }, { value: 'ANALYSIS', label: 'Analysis' }, { value: 'saved', label: 'Bookmarked' }];

export function News() {
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { const id = setTimeout(() => { setQuery(q); setPage(1); }, 300); return () => clearTimeout(id); }, [q]);

  const state = useApi(() => (cat === 'saved' ? api.get('/news/bookmarks').then((r) => ({ data: { data: { items: r.data.data, total: r.data.data.length, page: 1, limit: 100 } } }))
    : api.get('/news', { params: { category: cat || undefined, q: query || undefined, page, limit: 10 } })), [cat, query, page]);
  const bookmark = async (id) => { try { const r = await api.post(`/news/${id}/bookmark`); toast.success(r.data.data.bookmarked ? 'Bookmarked' : 'Bookmark removed'); if (cat === 'saved') state.refresh(); } catch (e) { toast.error(errMsg(e)); } };

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Market news</h1>
      <div className="flex flex-wrap items-center gap-3"><Tabs tabs={CATS} value={cat} onChange={(v) => { setCat(v); setPage(1); }} /><input className="input max-w-xs" placeholder="Search news" aria-label="Search news" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <Card pad={false}>
        <Async state={state}>{(d) => d.items.length === 0 ? (
          <EmptyState icon={Newspaper} title="No articles" text="TradeX never invents news. Articles appear here once an admin syncs them from a news provider (needs a NEWS_API_KEY on the server) or adds them manually." />
        ) : (
          <>
            <ul>{d.items.map((n) => (
              <li key={n.id} className="tr flex items-start justify-between gap-4 px-5 py-4">
                <div><Link to={`/news/${n.id}`} className="font-bold hover:text-brand">{n.title}</Link>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">{n.summary}</p>
                  <p className="mt-1 flex items-center gap-2 text-xs text-slate-400"><Badge>{n.category}</Badge>{n.source} · {dateTime(n.publishedAt)}</p></div>
                <button aria-label="Bookmark" className="rounded p-2 hover:bg-slate-100 dark:hover:bg-night-line" onClick={() => bookmark(n.id)}><Bookmark className="h-4 w-4" /></button>
              </li>))}</ul>
            {cat !== 'saved' && <Pagination page={d.page} limit={d.limit} total={d.total} onPage={setPage} />}
          </>
        )}</Async>
      </Card>
    </div>
  );
}

export function NewsDetail() {
  const { id } = useParams();
  const state = useApi(() => api.get(`/news/${id}`), [id]);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link to="/news" className="link text-sm">← Back to news</Link>
      <Async state={state}>{(n) => (
        <Card>
          <Badge>{n.category}</Badge>
          <h1 className="mt-2 text-2xl font-extrabold">{n.title}</h1>
          <p className="mt-1 text-xs text-slate-500">{n.source} · {dateTime(n.publishedAt)}</p>
          <p className="mt-4 leading-relaxed">{n.summary || 'No summary was provided by the source.'}</p>
          {n.url && <a href={n.url} target="_blank" rel="noopener noreferrer" className="btn-primary mt-5"><ExternalLink className="h-4 w-4" /> Read the full story at {n.source}</a>}
        </Card>
      )}</Async>
    </div>
  );
}
