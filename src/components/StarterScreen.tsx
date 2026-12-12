import React from 'react';
import { HelpCircle, Music, Play, Settings, VolumeX } from 'lucide-react';
import { SoundtrackId } from '../game/types';
import { SOUNDTRACK_META } from '../game/rules';

interface StarterScreenProps {
  onStartSinglePlayer: () => void;
  onOpenSettings: () => void;
  onOpenControls: () => void;
  musicEnabled: boolean;
  soundtrackId: SoundtrackId;
  onToggleMusic: () => void;
}

export const StarterScreen: React.FC<StarterScreenProps> = ({
  onStartSinglePlayer,
  onOpenSettings,
  onOpenControls,
  musicEnabled,
  soundtrackId,
  onToggleMusic,
}) => {
  const trackInfo = SOUNDTRACK_META[soundtrackId];

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col justify-between pointer-events-none"
      role="region"
      aria-label="Starter Screen"
    >
      {/* Measured directional contrast scrim so left title lockup stays crisp over sunlit 3D world */}
      <div
        className="absolute inset-0 bg-gradient-to-r from-slate-950/88 via-slate-950/55 to-transparent pointer-events-none"
        aria-hidden="true"
      />
      <div
        className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/80 to-transparent pointer-events-none"
        aria-hidden="true"
      />

      {/* Top Utility Row: Soundtrack quick toggle */}
      <div className="relative z-10 flex items-center justify-end p-6 pointer-events-none">
        <button
          type="button"
          onClick={onToggleMusic}
          aria-label={musicEnabled ? `Mute soundtrack (${trackInfo.title})` : `Play soundtrack (${trackInfo.title})`}
          className="pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-950/85 border border-white/15 hover:bg-slate-900 text-slate-100 text-xs font-medium transition-colors shadow-lg whitespace-nowrap shrink-0"
        >
          {musicEnabled ? (
            <Music className="w-4 h-4 text-amber-400" aria-hidden="true" />
          ) : (
            <VolumeX className="w-4 h-4 text-slate-400" aria-hidden="true" />
          )}
          <span>
            {musicEnabled ? `Soundtrack: ${trackInfo.title}` : 'Soundtrack: Off'}
          </span>
        </button>
      </div>

      {/* Main Focal Lockup & Menu Actions (Left-third asymmetric composition) */}
      <main className="relative z-10 flex-1 flex items-center px-8 sm:px-14 lg:px-20">
        <div className="max-w-md w-full flex flex-col items-start gap-7 pointer-events-auto">
          {/* Bespoke SVG Dragon Crest Emblem */}
          <div className="flex items-center gap-4">
            <svg
              viewBox="0 0 64 64"
              className="w-14 h-14 shrink-0 drop-shadow-lg"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="crestFill" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stopColor="#a855f7" />
                  <stop offset="100%" stopColor="#6d28d9" />
                </linearGradient>
              </defs>
              <polygon
                points="32,4 58,18 52,48 32,60 12,48 6,18"
                fill="#0f172a"
                stroke="#f59e0b"
                strokeWidth="2.5"
              />
              <path
                d="M16 34 L26 22 L32 28 L38 22 L48 34 L40 44 L32 39 L24 44 Z"
                fill="url(#crestFill)"
                stroke="#f8fafc"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <polygon points="27,31 30,29 29,33" fill="#fde047" />
              <polygon points="37,31 34,29 35,33" fill="#fde047" />
            </svg>

            <div>
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight text-white text-balance leading-[1.06] drop-shadow-md">
                Dragon Craft 3D
              </h1>
              <p className="text-sm text-slate-300 mt-1.5">
                Tame elemental wyverns, build voxel strongholds, and soar across sunlit skies.
              </p>
            </div>
          </div>

          {/* Primary Menu Actions (<= 3 primary actions) */}
          <div className="w-full max-w-xs flex flex-col gap-3">
            <button
              type="button"
              data-start="true"
              onClick={onStartSinglePlayer}
              className="w-full py-3.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.99] text-slate-950 font-display font-bold text-base flex items-center justify-center gap-2.5 shadow-xl transition-all whitespace-nowrap"
            >
              <Play className="w-5 h-5 fill-slate-950" aria-hidden="true" />
              <span>Single Player</span>
            </button>

            <button
              type="button"
              onClick={onOpenSettings}
              className="w-full py-3 px-5 rounded-xl bg-slate-900/92 hover:bg-slate-800 border border-white/15 text-white font-semibold text-sm flex items-center justify-center gap-2.5 shadow-lg transition-colors whitespace-nowrap"
            >
              <Settings className="w-4 h-4 text-slate-300" aria-hidden="true" />
              <span>Settings</span>
            </button>

            <button
              type="button"
              onClick={onOpenControls}
              className="w-full py-3 px-5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-white/12 text-slate-200 font-semibold text-sm flex items-center justify-center gap-2.5 shadow-lg transition-colors whitespace-nowrap"
            >
              <HelpCircle className="w-4 h-4 text-slate-400" aria-hidden="true" />
              <span>Controls & Guide</span>
            </button>
          </div>
        </div>
      </main>

      {/* Bottom Safe Margin Control Hint */}
      <div className="relative z-10 px-8 sm:px-14 lg:px-20 pb-6 flex items-center justify-between text-xs text-slate-300/90 pointer-events-none">
        <span>WASD Move · Space Jump · E Inventory · C Craft · Esc Pause</span>
        <span className="hidden sm:inline text-slate-400">Press Enter to launch</span>
      </div>
    </div>
  );
};
