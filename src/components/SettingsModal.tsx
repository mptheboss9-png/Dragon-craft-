import React from 'react';
import { Eye, Feather, Music, Shield, Sliders, Sun, Volume2, X } from 'lucide-react';
import { GameSettings, PlayMode, SoundtrackId, TimeCycleSpeed, TimeOfDayPreset } from '../game/types';
import { SOUNDTRACK_META } from '../game/rules';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  playMode: PlayMode;
  onChangePlayMode: (mode: PlayMode) => void;
  worldType: 'hills' | 'mountains' | 'flat';
  onChangeWorldType: (type: 'hills' | 'mountains' | 'flat') => void;
  timePhase: TimeOfDayPreset;
  timeClock: string;
  onSelectTimePreset: (tod: TimeOfDayPreset) => void;
  cameraMode: 'first' | 'third';
  onChangeCameraMode: (mode: 'first' | 'third') => void;
  onClose: () => void;
  onPreviewMusic?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdateSettings,
  playMode,
  onChangePlayMode,
  worldType,
  onChangeWorldType,
  timePhase,
  timeClock,
  onSelectTimePreset,
  cameraMode,
  onChangeCameraMode,
  onClose,
  onPreviewMusic,
}) => {
  const tracks = Object.entries(SOUNDTRACK_META) as [
    SoundtrackId,
    { title: string; subtitle: string; bpm: number },
  ][];

  return (
    <div
      className="fixed inset-0 bg-slate-950/82 flex items-center justify-center p-4 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="bg-slate-900 border border-white/15 rounded-2xl w-full max-w-xl p-6 flex flex-col gap-5 shadow-2xl max-h-[88vh]">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Sliders className="w-5 h-5 text-amber-400" aria-hidden="true" />
            <h2 id="settings-modal-title" className="font-display font-semibold text-lg text-white">
              Game Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Settings"
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex flex-col gap-6 overflow-y-auto pr-1">
          {/* Soundtrack & Audio */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Music className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <h3>Soundtrack & Audio</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-200">Soundtrack Music</span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = !settings.musicEnabled;
                      onUpdateSettings({ musicEnabled: next });
                      if (next && onPreviewMusic) onPreviewMusic();
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      settings.musicEnabled
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {settings.musicEnabled ? 'On' : 'Off'}
                  </button>
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <label htmlFor="music-volume-slider">Music Volume</label>
                    <span className="font-mono-num text-slate-200">
                      {Math.round(settings.musicVolume * 100)}%
                    </span>
                  </div>
                  <input
                    id="music-volume-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(settings.musicVolume * 100)}
                    onChange={(e) =>
                      onUpdateSettings({ musicVolume: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-200">Sound Effects</span>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ sfxEnabled: !settings.sfxEnabled })}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      settings.sfxEnabled
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-800 text-slate-300'
                    }`}
                  >
                    {settings.sfxEnabled ? 'On' : 'Off'}
                  </button>
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <label htmlFor="sfx-volume-slider">SFX Volume</label>
                    <span className="font-mono-num text-slate-200">
                      {Math.round(settings.sfxVolume * 100)}%
                    </span>
                  </div>
                  <input
                    id="sfx-volume-slider"
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(settings.sfxVolume * 100)}
                    onChange={(e) =>
                      onUpdateSettings({ sfxVolume: Number(e.target.value) / 100 })
                    }
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-slate-400">Soundtrack Theme</span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {tracks.map(([id, info]) => {
                  const active = settings.soundtrackId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        onUpdateSettings({ soundtrackId: id, musicEnabled: true });
                        if (onPreviewMusic) onPreviewMusic();
                      }}
                      className={`p-3 rounded-xl border text-left flex flex-col gap-1 transition-colors ${
                        active
                          ? 'bg-amber-500/15 border-amber-400/80 text-white'
                          : 'bg-slate-950/60 border-white/10 text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold truncate">{info.title}</span>
                        <Volume2
                          className={`w-3.5 h-3.5 shrink-0 ${
                            active ? 'text-amber-400' : 'text-slate-500'
                          }`}
                          aria-hidden="true"
                        />
                      </div>
                      <span className="text-[11px] text-slate-400 line-clamp-2">{info.subtitle}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* World & Atmosphere */}
          <section className="flex flex-col gap-3 border-t border-white/10 pt-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <h3>World & Atmosphere</h3>
              </div>
              <span className="font-mono-num text-xs text-slate-300 capitalize">
                {timePhase} · {timeClock}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-slate-400">Game Mode</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangePlayMode('survival')}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    playMode === 'survival'
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                      : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Survival</span>
                </button>
                <button
                  type="button"
                  onClick={() => onChangePlayMode('creative')}
                  className={`py-2 px-3 rounded-lg border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                    playMode === 'creative'
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  <Feather className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Creative</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-slate-400">Terrain Preset</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['hills', 'mountains', 'flat'] as const).map((type) => (
                    <button
                      key={type}
                      type="button"
                      onClick={() => onChangeWorldType(type)}
                      className={`py-2 rounded-lg border text-xs font-semibold capitalize transition-colors ${
                        worldType === type
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {type}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-slate-400">Time of Day</span>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['dawn', 'day', 'sunset', 'night'] as const).map((tod) => (
                    <button
                      key={tod}
                      type="button"
                      onClick={() => onSelectTimePreset(tod)}
                      className={`py-2 rounded-lg border text-xs font-semibold capitalize transition-colors ${
                        timePhase === tod
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {tod}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10 flex items-center justify-between">
                <div>
                  <span className="text-xs font-medium text-slate-200 block">Auto Time Cycle</span>
                  <span className="text-[11px] text-slate-400">Smooth solar & lunar progression</span>
                </div>
                <button
                  type="button"
                  onClick={() => onUpdateSettings({ autoTimeCycle: !settings.autoTimeCycle })}
                  aria-label="Toggle Auto Time Cycle"
                  className={`px-3 py-1 rounded-lg text-xs font-semibold transition-colors ${
                    settings.autoTimeCycle
                      ? 'bg-amber-500 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {settings.autoTimeCycle ? 'On' : 'Off'}
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/75 border border-white/10 flex flex-col gap-2">
                <span className="text-xs font-medium text-slate-200">Cycle Speed</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {([
                    { id: 'relaxed', label: 'Relaxed' },
                    { id: 'normal', label: 'Normal' },
                    { id: 'fast', label: 'Fast' },
                  ] as { id: TimeCycleSpeed; label: string }[]).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!settings.autoTimeCycle}
                      onClick={() => onUpdateSettings({ timeCycleSpeed: opt.id })}
                      className={`py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        !settings.autoTimeCycle
                          ? 'bg-slate-900/40 border-white/5 text-slate-600 cursor-not-allowed'
                          : settings.timeCycleSpeed === opt.id
                          ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                          : 'bg-slate-900 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Camera & Controls */}
          <section className="flex flex-col gap-3 border-t border-white/10 pt-4">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Eye className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <h3>Camera & Controls</h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <div className="flex flex-col gap-2">
                <span className="text-xs font-medium text-slate-400">Camera Perspective</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['third', 'first'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => onChangeCameraMode(mode)}
                      className={`py-2 rounded-lg border text-xs font-semibold transition-colors ${
                        cameraMode === mode
                          ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                          : 'bg-slate-950/60 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {mode === 'third' ? '3rd Person' : '1st Person'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <label htmlFor="look-sensitivity-slider">Look Sensitivity</label>
                  <span className="font-mono-num text-slate-200">
                    {settings.lookSensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  id="look-sensitivity-slider"
                  type="range"
                  min={4}
                  max={20}
                  value={Math.round(settings.lookSensitivity * 10)}
                  onChange={(e) =>
                    onUpdateSettings({ lookSensitivity: Number(e.target.value) / 10 })
                  }
                  className="w-full accent-sky-400 cursor-pointer"
                />
              </div>
            </div>
          </section>
        </div>

        <div className="border-t border-white/10 pt-3 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 rounded-xl text-xs font-bold text-slate-950 transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
