import React from 'react';
import { Lock, Play } from 'lucide-react';
import type { MatchPublic } from '../types';

interface MatchCardProps {
  match: MatchPublic;
  onWatch: (match: MatchPublic) => void;
}

function teamInitials(name: string): string {
  const words = name.trim().split(/\s+/);
  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  return name.slice(0, 3).toUpperCase();
}

function formatKickoff(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const TeamCrest: React.FC<{ name: string; logoUrl: string }> = ({ name, logoUrl }) => {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`${name} logo`}
        referrerPolicy="no-referrer"
        className="w-10 h-10 rounded-full object-cover border border-[#1C2940] bg-[#06090C] shrink-0"
      />
    );
  }
  return (
    <div className="w-10 h-10 rounded-full border border-[#1C2940] bg-[#111B30] flex items-center justify-center text-xs font-mono font-semibold text-[#F5F8FA] shrink-0">
      {teamInitials(name)}
    </div>
  );
};

export const MatchCard: React.FC<MatchCardProps> = ({ match, onWatch }) => {
  const isLive = match.status === 'live';
  const isPremium = match.accessTier === 'premium';

  return (
    <div className="rounded-xl border border-[#1C2940] bg-[#0B1220] hover:border-[#2A3D5E] transition-colors p-4 flex flex-col justify-between gap-4">
      <div className="space-y-3">
        {/* Clean unboxed metadata row */}
        <div className="flex items-center justify-between gap-2 text-xs text-[#8B9BB4]">
          <span className="truncate font-medium text-[#CBD5E1]">{match.leagueName}</span>
          <span className={`font-mono font-semibold shrink-0 ${isPremium ? 'text-amber-400' : 'text-[#00C853]'}`}>
            {isPremium ? 'PREMIUM' : 'FREE'}
          </span>
        </div>

        {/* Teams & Score / Kickoff */}
        <div className="flex items-center justify-between gap-2 py-1">
          <div className="flex flex-col items-center gap-1.5 w-[36%] text-center">
            <TeamCrest name={match.homeTeam} logoUrl={match.homeLogo} />
            <span className="text-xs sm:text-sm font-medium text-[#F5F8FA] leading-tight line-clamp-2">
              {match.homeTeam}
            </span>
          </div>

          <div className="flex flex-col items-center justify-center text-center w-[28%]">
            {match.status !== 'upcoming' ? (
              <div className="font-mono text-xl font-bold tabular-nums text-[#F5F8FA]">
                {match.homeScore} : {match.awayScore}
              </div>
            ) : (
              <div className="font-mono text-sm font-semibold text-[#CBD5E1]">VS</div>
            )}
            <div
              className={`text-[11px] font-mono mt-1 ${
                isLive ? 'text-red-400 font-semibold' : 'text-[#8B9BB4]'
              }`}
            >
              {isLive ? 'LIVE NOW' : match.status === 'ended' ? 'FULL TIME' : formatKickoff(match.kickoffAt)}
            </div>
          </div>

          <div className="flex flex-col items-center gap-1.5 w-[36%] text-center">
            <TeamCrest name={match.awayTeam} logoUrl={match.awayLogo} />
            <span className="text-xs sm:text-sm font-medium text-[#F5F8FA] leading-tight line-clamp-2">
              {match.awayTeam}
            </span>
          </div>
        </div>
      </div>

      {/* Footer Action */}
      <div className="pt-3 border-t border-[#1C2940] flex items-center justify-between gap-2">
        <span className="text-[11px] text-[#8B9BB4] truncate">
          {match.hasStream
            ? `${(match.streamType || 'hls').toUpperCase()} Ready`
            : 'Source pending'}
        </span>
        <button
          onClick={() => onWatch(match)}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isPremium
              ? 'bg-amber-400/15 text-amber-300 border border-amber-400/35 hover:bg-amber-400/25'
              : 'bg-[#00C853] text-[#06090C] hover:bg-[#00a844]'
          }`}
        >
          {isPremium ? <Lock className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
          {isLive ? 'Watch Live' : 'Match Details'}
        </button>
      </div>
    </div>
  );
};
