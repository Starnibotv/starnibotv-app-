import React, { useMemo, useState } from 'react';
import { Activity, Newspaper, Search, Tv } from 'lucide-react';
import { formatEatDate } from '../lib/eatTime';
import type { AppPage, LeagueRegion, NewsItem } from '../types';

interface NewsViewProps {
  news: NewsItem[];
  onNavigate: (page: AppPage) => void;
}

const REGIONS: Array<'All' | LeagueRegion> = ['All', 'Tanzania', 'Africa', 'Europe', 'Worldwide'];

export const NewsView: React.FC<NewsViewProps> = ({ news, onNavigate }) => {
  const [region, setRegion] = useState<'All' | LeagueRegion>('All');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return news.filter((item) => {
      if (region !== 'All' && item.region !== region) return false;
      if (q && !`${item.title} ${item.summary} ${item.region}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [news, region, query]);

  return (
    <div className="space-y-6 animate-view-enter">
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Newspaper className="w-5 h-5 text-[#00C853]" />
            <h1 className="text-2xl font-semibold text-[#F5F8FA]">Football News</h1>
          </div>
          <p className="text-sm text-[#8B9BB4] mt-1">
            Official platform stories and football updates managed by Starnibo Football TV editors.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onNavigate('football-centre')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1C2940] bg-[#0B1220] text-xs font-medium text-[#CBD5E1] hover:border-[#00C853] cursor-pointer whitespace-nowrap"
          >
            <Activity className="w-3.5 h-3.5 text-[#00C853]" />
            Football Centre
          </button>
          <button
            type="button"
            onClick={() => onNavigate('live')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#1C2940] bg-[#0B1220] text-xs font-medium text-[#CBD5E1] hover:border-[#00C853] cursor-pointer whitespace-nowrap"
          >
            <Tv className="w-3.5 h-3.5 text-red-400" />
            Live TV
          </button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1 min-w-0">
          <Search className="w-4 h-4 text-[#8B9BB4] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search headlines..."
            className="w-full pl-10 pr-4 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#0B1220] text-[#F5F8FA] focus:outline-none focus:border-[#00C853]"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#0B1220] border border-[#1C2940] self-start">
          {REGIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRegion(r)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer whitespace-nowrap ${
                region === r ? 'bg-[#111B30] text-[#00C853]' : 'text-[#8B9BB4] hover:text-[#F5F8FA]'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-8 text-center text-sm text-[#8B9BB4]">
          No football news stories match your filter right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 flex flex-col gap-2.5 hover:border-[#2A3D5E] transition-colors"
            >
              <div className="flex items-center justify-between gap-2 text-[11px] text-[#8B9BB4]">
                <span className="font-semibold text-[#00C853] uppercase tracking-wider">{item.region}</span>
                <span className="tabular-nums">{formatEatDate(item.publishedAt)}</span>
              </div>
              <h2 className="text-base font-semibold text-[#F5F8FA] leading-snug">{item.title}</h2>
              <p className="text-xs sm:text-sm text-[#CBD5E1] leading-relaxed">{item.summary}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
