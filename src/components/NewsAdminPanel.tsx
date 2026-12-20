import React, { useState } from 'react';
import { Newspaper, Pencil, Plus, Trash2, X } from 'lucide-react';
import { createNews, deleteNews, updateNews } from '../lib/api';
import { formatEatDate } from '../lib/eatTime';
import type { LeagueRegion, NewsItem } from '../types';

interface NewsAdminPanelProps {
  token: string;
  news: NewsItem[];
  onChanged: (message: string) => Promise<void>;
}

const REGIONS: LeagueRegion[] = ['Tanzania', 'Africa', 'Europe', 'Worldwide'];

export const NewsAdminPanel: React.FC<NewsAdminPanelProps> = ({ token, news, onChanged }) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [summary, setSummary] = useState('');
  const [region, setRegion] = useState<LeagueRegion>('Tanzania');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setEditingId(null);
    setTitle('');
    setSummary('');
    setRegion('Tanzania');
    setError(null);
  };

  const startEdit = (item: NewsItem) => {
    setEditingId(item.id);
    setTitle(item.title);
    setSummary(item.summary);
    setRegion(item.region);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload = { title: title.trim(), summary: summary.trim(), region };
      if (editingId) {
        await updateNews(token, editingId, payload);
        reset();
        await onChanged('News article updated.');
      } else {
        await createNews(token, payload);
        reset();
        await onChanged('News article published.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save news article.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Newspaper className="w-4 h-4 text-[#00C853]" />
            <h2 className="text-base font-semibold text-[#F5F8FA]">
              {editingId ? 'Edit Football News Story' : 'Publish Football News Story'}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={reset}
              className="inline-flex items-center gap-1 text-xs text-[#8B9BB4] hover:text-[#F5F8FA] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
          )}
        </div>

        {error && (
          <div className="px-3 py-2 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <input
            required
            placeholder="Headline"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
          />
          <select
            value={region}
            onChange={(e) => setRegion(e.target.value as LeagueRegion)}
            className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
          >
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>

        <textarea
          required
          rows={3}
          placeholder="Summary / story content..."
          value={summary}
          onChange={(e) => setSummary(e.target.value)}
          className="w-full px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
        />

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          <Plus className="w-4 h-4" />
          {editingId ? 'Save Changes' : 'Publish Story'}
        </button>
      </form>

      <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[#1C2940] text-left text-[#8B9BB4]">
              <th className="py-3 px-4">Headline</th>
              <th className="py-3 px-4">Region</th>
              <th className="py-3 px-4">Published (EAT)</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1C2940]">
            {news.length === 0 ? (
              <tr>
                <td colSpan={4} className="py-6 text-center text-[#8B9BB4]">
                  No news stories published yet.
                </td>
              </tr>
            ) : (
              news.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#F5F8FA]">{item.title}</div>
                    <div className="text-[11px] text-[#8B9BB4] line-clamp-1 max-w-md">{item.summary}</div>
                  </td>
                  <td className="py-3 px-4 text-[#00C853] font-medium">{item.region}</td>
                  <td className="py-3 px-4 text-[#8B9BB4] tabular-nums whitespace-nowrap">
                    {formatEatDate(item.publishedAt)}
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      aria-label={`Edit ${item.title}`}
                      className="text-[#CBD5E1] hover:text-[#00C853] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4 inline" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void deleteNews(token, item.id)
                          .then(() => onChanged('News article removed.'))
                          .catch((err: unknown) =>
                            setError(err instanceof Error ? err.message : 'Unable to delete article.')
                          )
                      }
                      aria-label={`Delete ${item.title}`}
                      className="text-[#8B9BB4] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 inline" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
