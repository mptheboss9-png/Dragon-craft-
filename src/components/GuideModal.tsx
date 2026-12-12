import React, { useState } from 'react';
import { Compass, Feather, Hammer, MapPin, Shield, Sparkles, X } from 'lucide-react';
import { PlayMode } from '../game/types';

interface GuideModalProps {
  playMode: PlayMode;
  tamedCount: number;
  creativeFlying: boolean;
  onChangePlayMode: (mode: PlayMode) => void;
  onToggleCreativeFlight: () => void;
  onCallSunny: () => void;
  onOpenCrafting: () => void;
  onOpenWorldMenu: () => void;
  onClose: () => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({
  playMode,
  tamedCount,
  creativeFlying,
  onChangePlayMode,
  onToggleCreativeFlight,
  onCallSunny,
  onOpenCrafting,
  onOpenWorldMenu,
  onClose,
}) => {
  const [tab, setTab] = useState<'survival' | 'creative' | 'radar'>(
    playMode === 'creative' ? 'creative' : 'survival'
  );

  return (
    <div
      className="fixed inset-0 bg-slate-950/80 flex items-center justify-center p-4 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-modal-title"
    >
      <div className="bg-slate-900 border border-yellow-400/25 rounded-2xl w-full max-w-2xl p-6 flex flex-col gap-5 shadow-2xl max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-yellow-400/15 border border-yellow-400/50 flex items-center justify-center shrink-0">
              <Sparkles className="w-5 h-5 text-yellow-300" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="guide-modal-title" className="font-display font-bold text-lg text-white">
                  Sunny · Explorer Guide
                </h2>
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize ${
                    playMode === 'creative'
                      ? 'bg-sky-500/20 text-sky-300 border border-sky-400/40'
                      : 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                  }`}
                >
                  {playMode} Mode
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Friendly AI companion · Instructions for Survival & Creative play
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close Sunny Guide"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              onChangePlayMode('survival');
              setTab('survival');
            }}
            className={`p-3.5 rounded-xl border text-left transition-colors ${
              playMode === 'survival'
                ? 'bg-emerald-500/15 border-emerald-400 text-white'
                : 'bg-slate-950/70 border-white/10 text-slate-300 hover:bg-slate-800/80'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-display font-semibold text-sm flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                Survival Mode
              </span>
              {playMode === 'survival' && (
                <span className="text-[11px] font-semibold text-emerald-300">Active</span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Mine blocks, gather ores, craft gear from recipes, hatch eggs, and tame wild dragons.
            </p>
          </button>

          <button
            type="button"
            onClick={() => {
              onChangePlayMode('creative');
              setTab('creative');
            }}
            className={`p-3.5 rounded-xl border text-left transition-colors ${
              playMode === 'creative'
                ? 'bg-sky-500/15 border-sky-400 text-white'
                : 'bg-slate-950/70 border-white/10 text-slate-300 hover:bg-slate-800/80'
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="font-display font-semibold text-sm flex items-center gap-1.5">
                <Feather className="w-4 h-4 text-sky-400" aria-hidden="true" />
                Creative Mode
              </span>
              {playMode === 'creative' && (
                <span className="text-[11px] font-semibold text-sky-300">Active</span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Unlimited building blocks, free crafting, and free Creative Flight (V or double-Space).
            </p>
          </button>
        </div>

        {/* Instruction Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-950 rounded-xl border border-white/10">
          {([
            { id: 'survival', label: 'Survival Guide' },
            { id: 'creative', label: 'Creative Guide' },
            { id: 'radar', label: 'Radar & Controls' },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-semibold transition-colors ${
                tab === item.id
                  ? 'bg-yellow-400 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Tab Body */}
        <div className="overflow-y-auto pr-1 space-y-3 max-h-[38vh]">
          {tab === 'survival' && (
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-1">
                <h3 className="font-semibold text-sm text-yellow-300">1. Gather & Build</h3>
                <p>
                  Aim the crosshair at any block and <strong>Left Click</strong> (or tap Mine) to
                  harvest it into your satchel. Select a block with keys <strong>1–0</strong> and{' '}
                  <strong>Right Click</strong> (or tap Place) to build.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-1">
                <h3 className="font-semibold text-sm text-yellow-300">
                  2. Hatch the Dragon Egg ({tamedCount > 0 ? `${tamedCount} tamed` : 'Starter Quest'})
                </h3>
                <p>
                  Visit the stone altar near <strong>X: 3, Z: -3</strong> and break the dark violet{' '}
                  <strong>Dragon Egg</strong> to hatch a loyal baby dragon that follows you! Feed it{' '}
                  <strong>Golden Apples</strong> (Slot 0) to grow it into a rideable adult.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-1">
                <h3 className="font-semibold text-sm text-yellow-300">3. Tame, Craft & Ride</h3>
                <p>
                  Hold <strong>Raw Salmon</strong> (Slot 9) and press <strong>F</strong> near a wild
                  dragon to tame it. Press <strong>C</strong> to craft Dragon Saddles, Armor, and
                  Potions, press <strong>E</strong> to equip them, and press <strong>R</strong> to
                  ride and breathe fire (<strong>F</strong>).
                </p>
              </div>
            </div>
          )}

          {tab === 'creative' && (
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-1">
                <h3 className="font-semibold text-sm text-sky-300">1. Unlimited Blocks & Crafting</h3>
                <p>
                  In Creative Mode, placing blocks never depletes your hotbar stock—build towering
                  castles, glass skybridges, and Dragon Egg shrines freely. Open{' '}
                  <strong>Craft (C)</strong> to forge any Saddle, Armor, or Potion without material
                  limits.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-1.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-semibold text-sm text-sky-300">2. Free Creative Flight</h3>
                  {playMode === 'creative' && (
                    <button
                      type="button"
                      onClick={onToggleCreativeFlight}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                        creativeFlying
                          ? 'bg-sky-500 text-slate-950'
                          : 'bg-slate-800 text-sky-200 hover:bg-slate-700'
                      }`}
                    >
                      {creativeFlying ? 'Flight Active (Land)' : 'Take Off (V)'}
                    </button>
                  )}
                </div>
                <p>
                  Double-tap <strong>Space</strong> or press <strong>V</strong> while in Creative Mode
                  to hover and fly. Hold <strong>Space</strong> to ascend, <strong>Q</strong> (or{' '}
                  <strong>Shift</strong>) to descend, and <strong>WASD</strong> to cruise across the
                  sky.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-1">
                <h3 className="font-semibold text-sm text-sky-300">3. Instant Dragon Sanctuary</h3>
                <p>
                  Open <strong>World & Dragons</strong> anytime to spawn wild or already-tamed Ender,
                  Fire, Forest, Ice, and Golden dragons and switch between Hills, Mountains, and Flat
                  arenas.
                </p>
              </div>
            </div>
          )}

          {tab === 'radar' && (
            <div className="space-y-2.5 text-xs text-slate-300">
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-2">
                <h3 className="font-semibold text-sm text-amber-300">Top-Right Mini-Map Radar</h3>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-white inline-block shrink-0" />
                    <span>White Arrow: Your Position & Heading</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-yellow-400 inline-block shrink-0" />
                    <span>Yellow Dot: Sunny (Guide NPC)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-emerald-400 inline-block shrink-0" />
                    <span>Emerald Dot: Tamed Dragon</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full bg-rose-500 inline-block shrink-0" />
                    <span>Crimson Dot: Wild Dragon</span>
                  </div>
                </div>
                <p className="text-slate-400 pt-1">
                  The radar rotates with your view so objects directly ahead on screen always appear at
                  the top of the radar. Terrain tiles reflect live mined and placed blocks!
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-950/75 border border-white/10 space-y-1">
                <h3 className="font-semibold text-sm text-amber-300">Quick Shortcuts</h3>
                <p className="font-mono-num text-[11px] text-slate-300">
                  G Talk to Sunny · V Creative Flight · E Inventory · C Craft · F Tame/Fire · R Ride · Esc Pause
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer Quick Actions */}
        <div className="border-t border-white/10 pt-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onCallSunny();
                onClose();
              }}
              className="px-3 py-2 rounded-xl bg-yellow-400/15 hover:bg-yellow-400/25 border border-yellow-400/40 text-yellow-200 text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Call Sunny Here</span>
            </button>
            <button
              type="button"
              onClick={onOpenCrafting}
              className="px-3 py-2 rounded-xl bg-purple-600/80 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Hammer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Crafting</span>
            </button>
            <button
              type="button"
              onClick={onOpenWorldMenu}
              className="px-3 py-2 rounded-xl bg-amber-600/80 hover:bg-amber-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
            >
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              <span>World & Dragons</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-yellow-400 hover:bg-yellow-300 text-slate-950 font-bold text-xs transition-colors"
          >
            Back to World
          </button>
        </div>
      </div>
    </div>
  );
};
