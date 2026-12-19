import React, { useMemo, useState } from 'react';
import { Crown } from 'lucide-react';
import { DailyChallengeConfig } from '../game/prng';
import { buildLeaderboard, LeaderboardTabMode, PlayerProfile } from '../game/rules';
import { GameSkin, getSkinById } from '../game/skins';
import { OrbPreviewGraphic } from './OrbPreviewGraphic';
import { getUiChrome } from './uiTheme';

interface LeaderboardDrawerProps {
  profile: PlayerProfile;
  skin: GameSkin;
  daily: DailyChallengeConfig;
  initialTab?: LeaderboardTabMode;
  onUpdateHandle: (nextHandle: string) => void;
  onClose: () => void;
}

export const LeaderboardDrawer: React.FC<LeaderboardDrawerProps> = ({
  profile,
  skin,
  daily,
  initialTab = 'endless',
  onUpdateHandle,
  onClose,
}) => {
  const [tab, setTab] = useState<LeaderboardTabMode>(initialTab);
  const [draftHandle, setDraftHandle] = useState(profile.handle);
  const [handleError, setHandleError] = useState('');
  const [savedNotice, setSavedNotice] = useState(false);

  const { ink, muted, surface, surfaceBorder, orbCore, sweetSpot } = skin.palette;
  const chrome = getUiChrome(skin);

  const entries = useMemo(
    () => buildLeaderboard(tab, profile, daily.dateKey),
    [tab, profile, daily.dateKey]
  );

  const playerEntry = entries.find((e) => e.isPlayer);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = draftHandle.trim();
    if (cleaned.length < 2) {
      setHandleError('Enter at least 2 characters.');
      return;
    }
    if (cleaned.length > 18) {
      setHandleError('Keep handle under 18 characters.');
      return;
    }
    setHandleError('');
    onUpdateHandle(cleaned);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{
        backgroundColor: chrome.backdropScrim,
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Leaderboards"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="animate-modal-enter w-full max-w-lg max-h-[86vh] rounded-t-xl sm:rounded-xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
          boxShadow: chrome.panelShadow,
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-4"
          style={{ borderColor: surfaceBorder }}
        >
          <div>
            <h2 className="font-display font-extrabold text-xl">Leaderboards</h2>
            <p className="text-xs font-medium mt-0.5 tabular-nums" style={{ color: muted }}>
              {playerEntry
                ? `Your Rank #${playerEntry.rank} · ${playerEntry.score.toLocaleString()} pts`
                : 'Play a run to post your rank'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboards"
            className="w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* 3-Mode Segmented Switcher & Player Handle Form */}
        <div className="px-6 pt-4 pb-3 flex flex-col gap-3 border-b" style={{ borderColor: surfaceBorder }}>
          <div
            className="grid grid-cols-3 p-1 rounded-xl border gap-1"
            style={{
              backgroundColor: skin.palette.bgBottom,
              borderColor: surfaceBorder,
            }}
            role="tablist"
            aria-label="Leaderboard mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'endless'}
              onClick={() => setTab('endless')}
              className="min-h-[40px] rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
              style={{
                backgroundColor: tab === 'endless' ? surface : 'transparent',
                color: tab === 'endless' ? ink : muted,
              }}
            >
              Endless
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'daily'}
              onClick={() => setTab('daily')}
              className="min-h-[40px] rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
              style={{
                backgroundColor: tab === 'daily' ? surface : 'transparent',
                color: tab === 'daily' ? ink : muted,
              }}
            >
              Daily #{daily.challengeNumber}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'blitz'}
              onClick={() => setTab('blitz')}
              className="min-h-[40px] rounded-lg text-xs font-bold cursor-pointer transition-colors whitespace-nowrap"
              style={{
                backgroundColor: tab === 'blitz' ? surface : 'transparent',
                color: tab === 'blitz' ? ink : muted,
              }}
            >
              Blitz 60s
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <label
                htmlFor="player-handle-input"
                className="block text-[11px] font-semibold mb-1"
                style={{ color: muted }}
              >
                Your Leaderboard Name
              </label>
              <input
                id="player-handle-input"
                type="text"
                value={draftHandle}
                onChange={(e) => {
                  setDraftHandle(e.target.value);
                  if (handleError) setHandleError('');
                }}
                maxLength={18}
                placeholder="Enter handle"
                className="w-full h-11 px-3 rounded-xl border text-sm font-semibold focus:outline-none"
                style={{
                  backgroundColor: skin.palette.bgBottom,
                  borderColor: handleError ? orbCore : surfaceBorder,
                  color: ink,
                }}
              />
            </div>
            <button
              type="submit"
              className="chamfer-sm h-11 px-4 font-display text-xs font-bold uppercase tracking-wider cursor-pointer transition-transform active:scale-95 shrink-0 whitespace-nowrap"
              style={{
                backgroundColor: orbCore,
                color: chrome.ctaInk,
              }}
            >
              {savedNotice ? 'Saved' : 'Save Name'}
            </button>
          </form>
          {handleError && (
            <p className="text-xs font-semibold" style={{ color: orbCore }} role="alert">
              {handleError}
            </p>
          )}
        </div>

        {/* Ranked Rows */}
        <div className="overflow-y-auto thin-scroll divide-y" style={{ borderColor: surfaceBorder }}>
          {entries.map((entry) => {
            const entrySkin = getSkinById(entry.skinId);
            return (
              <div
                key={entry.id}
                className="px-6 py-3 flex items-center justify-between gap-3"
                style={{
                  backgroundColor: entry.isPlayer
                    ? skin.isDark
                      ? 'rgba(250, 204, 21, 0.1)'
                      : 'rgba(255, 77, 79, 0.08)'
                    : 'transparent',
                  borderColor: surfaceBorder,
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-7 text-left font-mono-num text-sm font-bold shrink-0"
                    style={{ color: entry.rank <= 3 ? sweetSpot : muted }}
                  >
                    #{entry.rank}
                  </span>
                  <OrbPreviewGraphic skin={entrySkin} size={28} className="shrink-0" />
                  <div className="min-w-0">
                    <p className="text-sm font-bold truncate flex items-center gap-1.5">
                      <span>
                        {entry.handle}
                        {entry.isPlayer ? ' (You)' : ''}
                      </span>
                      {entry.isPlayer && profile.atelierPassActive && (
                        <Crown
                          size={13}
                          style={{ color: chrome.gold }}
                          aria-label="Atelier Pass Member"
                        />
                      )}
                    </p>
                    <p className="text-[11px] font-medium tabular-nums" style={{ color: muted }}>
                      {entry.maxCombo > 0 ? `Max ${entry.maxCombo}x combo` : 'No run recorded yet'}
                    </p>
                  </div>
                </div>

                <span className="font-mono-num text-sm sm:text-base font-bold shrink-0">
                  {entry.score.toLocaleString()}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
