import React, { useState } from 'react';
import { Pencil, Plus, Trash2, Tv, X } from 'lucide-react';
import { createTvChannel, deleteTvChannel, updateTvChannel } from '../lib/api';
import type { AccessTier, StreamType, TvChannelAdmin, TvChannelCategory } from '../types';

interface TvChannelsAdminPanelProps {
  token: string;
  channels: TvChannelAdmin[];
  onChanged: (message: string) => Promise<void>;
}

const CATEGORIES: TvChannelCategory[] = ['Tanzania', 'Africa', 'Europe', 'Sports'];

export const TvChannelsAdminPanel: React.FC<TvChannelsAdminPanelProps> = ({
  token,
  channels,
  onChanged,
}) => {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [category, setCategory] = useState<TvChannelCategory>('Tanzania');
  const [streamType, setStreamType] = useState<StreamType>('hls');
  const [streamUrl, setStreamUrl] = useState('');
  const [accessTier, setAccessTier] = useState<AccessTier>('free');
  const [broadcasterNote, setBroadcasterNote] = useState('');
  const [active, setActive] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setLogoUrl('');
    setCategory('Tanzania');
    setStreamType('hls');
    setStreamUrl('');
    setAccessTier('free');
    setBroadcasterNote('');
    setActive(true);
    setError(null);
  };

  const startEdit = (ch: TvChannelAdmin) => {
    setEditingId(ch.id);
    setName(ch.name);
    setLogoUrl(ch.logoUrl || '');
    setCategory(ch.category);
    setStreamType(ch.streamType);
    setStreamUrl(ch.streamUrl);
    setAccessTier(ch.accessTier);
    setBroadcasterNote(ch.broadcasterNote || '');
    setActive(ch.active);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        logoUrl: logoUrl.trim(),
        category,
        streamType,
        streamUrl: streamUrl.trim(),
        accessTier,
        broadcasterNote: broadcasterNote.trim() || 'Authorized TV Broadcast',
        active,
      };
      if (editingId) {
        await updateTvChannel(token, editingId, payload);
        resetForm();
        await onChanged('Authorized TV channel updated.');
      } else {
        await createTvChannel(token, payload);
        resetForm();
        await onChanged('Authorized TV channel added.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save TV channel.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="rounded-xl border border-[#1C2940] bg-[#0B1220] p-5 space-y-4"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Tv className="w-4 h-4 text-[#00C853]" />
            <h2 className="text-base font-semibold text-[#F5F8FA]">
              {editingId ? 'Edit Authorized TV Channel' : 'Add Authorized TV Channel'}
            </h2>
          </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs text-[#8B9BB4] hover:text-[#F5F8FA] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" /> Cancel
            </button>
          )}
        </div>

        <p className="text-xs text-[#8B9BB4]">
          Only add legally authorized HLS (.m3u8), DASH (.mpd), or official broadcaster embed URLs. Premium channel URLs are never exposed to unauthenticated or non-subscribed users.
        </p>

        {error && (
          <div className="px-3 py-2 rounded-lg border border-red-500/40 bg-red-500/10 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <input
            required
            placeholder="Channel name (e.g. Official Sports TV)"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as TvChannelCategory)}
            className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <select
              value={streamType}
              onChange={(e) => setStreamType(e.target.value as StreamType)}
              className="flex-1 px-2.5 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
            >
              <option value="hls">HLS (.m3u8)</option>
              <option value="dash">DASH (.mpd)</option>
              <option value="embed">Official Embed</option>
            </select>
            <select
              value={accessTier}
              onChange={(e) => setAccessTier(e.target.value as AccessTier)}
              className="flex-1 px-2.5 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
            >
              <option value="free">FREE</option>
              <option value="premium">PREMIUM</option>
            </select>
          </div>
          <input
            required
            placeholder="Authorized stream URL (https://...)"
            value={streamUrl}
            onChange={(e) => setStreamUrl(e.target.value)}
            className="sm:col-span-2 px-3 py-2 text-sm font-mono rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
          />
          <input
            placeholder="Channel logo URL (optional)"
            value={logoUrl}
            onChange={(e) => setLogoUrl(e.target.value)}
            className="px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
          />
          <input
            placeholder="Broadcaster license / source note"
            value={broadcasterNote}
            onChange={(e) => setBroadcasterNote(e.target.value)}
            className="sm:col-span-2 px-3 py-2 text-sm rounded-lg border border-[#1C2940] bg-[#06090C] text-[#F5F8FA]"
          />
          <label className="flex items-center gap-2 text-xs text-[#CBD5E1] px-2 cursor-pointer">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-[#00C853]"
            />
            Show channel on Live TV
          </label>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#00C853] text-[#06090C] text-sm font-semibold cursor-pointer disabled:opacity-60"
        >
          <Plus className="w-4 h-4" />
          {editingId ? 'Save Channel Changes' : 'Add Authorized Channel'}
        </button>
      </form>

      <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-[#1C2940] text-left text-[#8B9BB4]">
              <th className="py-3 px-4">Channel</th>
              <th className="py-3 px-4">Category</th>
              <th className="py-3 px-4">Format</th>
              <th className="py-3 px-4">Access</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#1C2940]">
            {channels.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-6 text-center text-[#8B9BB4]">
                  No authorized TV channels added yet. Use the form above to add licensed broadcasters.
                </td>
              </tr>
            ) : (
              channels.map((ch) => (
                <tr key={ch.id}>
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#F5F8FA]">{ch.name}</div>
                    <div className="text-[11px] text-[#8B9BB4] truncate max-w-[220px]">
                      {ch.broadcasterNote}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-[#CBD5E1]">{ch.category}</td>
                  <td className="py-3 px-4 font-mono uppercase text-[#CBD5E1]">{ch.streamType}</td>
                  <td
                    className={`py-3 px-4 font-mono uppercase font-semibold ${
                      ch.accessTier === 'premium' ? 'text-amber-400' : 'text-[#00C853]'
                    }`}
                  >
                    {ch.accessTier}
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() =>
                        void updateTvChannel(token, ch.id, { active: !ch.active })
                          .then(() => onChanged(`Channel "${ch.name}" ${ch.active ? 'hidden' : 'activated'}.`))
                          .catch((err: unknown) =>
                            setError(err instanceof Error ? err.message : 'Unable to toggle channel.')
                          )
                      }
                      className={`font-mono cursor-pointer ${
                        ch.active ? 'text-[#00C853]' : 'text-amber-400'
                      }`}
                    >
                      {ch.active ? 'ACTIVE' : 'HIDDEN'}
                    </button>
                  </td>
                  <td className="py-3 px-4 text-right space-x-2 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => startEdit(ch)}
                      aria-label={`Edit ${ch.name}`}
                      className="text-[#CBD5E1] hover:text-[#00C853] cursor-pointer"
                    >
                      <Pencil className="w-4 h-4 inline" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        void deleteTvChannel(token, ch.id)
                          .then(() => onChanged(`Channel "${ch.name}" removed.`))
                          .catch((err: unknown) =>
                            setError(err instanceof Error ? err.message : 'Unable to delete channel.')
                          )
                      }
                      aria-label={`Delete ${ch.name}`}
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
