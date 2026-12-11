import React from 'react';
import { CAMPAIGN_MISSIONS, formatMissionGoalLabel } from '../game/missions';
import { PlayerProfile } from '../game/rules';
import { GameSkin } from '../game/skins';

interface MissionsDrawerProps {
  profile: PlayerProfile;
  skin: GameSkin;
  onPlayMission: (missionIndex: number) => void;
  onClose: () => void;
}

export const MissionsDrawer: React.FC<MissionsDrawerProps> = ({
  profile,
  skin,
  onPlayMission,
  onClose,
}) => {
  const { ink, muted, surface, surfaceBorder, orbCore, sweetSpot, prismGate } = skin.palette;

  const totalStars = Object.values(profile.missionStars).reduce((acc, s) => acc + s, 0);
  const maxStars = CAMPAIGN_MISSIONS.length * 3;
  const chapters = [1, 2, 3] as const;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-0 sm:p-6"
      style={{
        backgroundColor: skin.isDark ? 'rgba(8, 10, 16, 0.74)' : 'rgba(24, 24, 27, 0.36)',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Campaign missions"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-2xl max-h-[86vh] rounded-t-3xl sm:rounded-3xl border shadow-2xl flex flex-col overflow-hidden"
        style={{
          backgroundColor: surface,
          borderColor: surfaceBorder,
          color: ink,
        }}
      >
        {/* Header */}
        <div
          className="px-6 py-4 border-b flex items-center justify-between gap-4"
          style={{ borderColor: surfaceBorder }}
        >
          <div>
            <h2 className="font-display font-extrabold text-xl">Constellation Missions</h2>
            <p className="text-xs font-medium mt-0.5 tabular-nums" style={{ color: muted }}>
              {Object.keys(profile.missionStars).length} of {CAMPAIGN_MISSIONS.length} cleared ·{' '}
              <span style={{ color: sweetSpot }} className="font-bold">
                ★ {totalStars}/{maxStars}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close campaign missions"
            className="w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer transition-transform active:scale-95"
            style={{ borderColor: surfaceBorder, color: ink }}
          >
            <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Chapters List */}
        <div className="p-5 sm:p-6 overflow-y-auto thin-scroll flex flex-col gap-6">
          {chapters.map((chapterNum) => {
            const chapterMissions = CAMPAIGN_MISSIONS.filter((m) => m.chapter === chapterNum);
            const chapterTitle = chapterMissions[0]?.chapterTitle ?? `Chapter ${chapterNum}`;
            const clearedInChapter = chapterMissions.filter(
              (m) => (profile.missionStars[m.index] ?? 0) > 0
            ).length;

            return (
              <section key={chapterNum} className="flex flex-col gap-3">
                <div className="flex items-baseline justify-between">
                  <h3 className="font-display font-bold text-base">
                    0{chapterNum}. {chapterTitle}
                  </h3>
                  <span className="text-xs font-mono-num font-semibold" style={{ color: muted }}>
                    {clearedInChapter}/{chapterMissions.length} cleared
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {chapterMissions.map((mission) => {
                    const unlocked = mission.index <= profile.highestUnlockedMission;
                    const stars: number = profile.missionStars[mission.index] ?? 0;
                    const isCurrent = mission.index === profile.highestUnlockedMission;

                    return (
                      <button
                        key={mission.index}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onPlayMission(mission.index)}
                        className="text-left rounded-2xl border p-4 flex flex-col justify-between gap-2.5 transition-transform duration-150 enabled:hover:scale-[1.01] enabled:active:scale-[0.985] enabled:cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                        style={{
                          backgroundColor: skin.palette.bgBottom,
                          borderColor: isCurrent ? orbCore : surfaceBorder,
                          color: ink,
                        }}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span
                              className="text-[11px] font-mono-num font-bold"
                              style={{ color: isCurrent ? orbCore : muted }}
                            >
                              Mission {mission.index + 1}
                              {!unlocked ? ' · Locked' : isCurrent ? ' · Next' : ''}
                            </span>
                            <p className="font-display font-bold text-sm leading-tight truncate mt-0.5">
                              {mission.name}
                            </p>
                          </div>
                          <span
                            className="font-mono-num text-xs font-bold shrink-0"
                            style={{ color: stars > 0 ? sweetSpot : muted }}
                            aria-label={`${stars} of 3 stars`}
                          >
                            {'★'.repeat(stars)}
                            {'☆'.repeat(3 - stars)}
                          </span>
                        </div>

                        <p className="text-xs leading-snug" style={{ color: muted }}>
                          {mission.subtitle}
                        </p>

                        <div
                          className="flex items-center justify-between text-[11px] font-mono-num font-semibold pt-1 border-t"
                          style={{ borderColor: surfaceBorder, color: muted }}
                        >
                          <span style={{ color: unlocked ? ink : muted }}>
                            Goal: {formatMissionGoalLabel(mission)}
                          </span>
                          <span style={{ color: stars === 0 ? prismGate : muted }}>
                            {stars === 0 ? `+${mission.rewardShards} Shards` : 'Replay'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
};
