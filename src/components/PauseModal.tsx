import React from 'react';
import { Home, Play, Settings, Sliders } from 'lucide-react';

interface PauseModalProps {
  tamedCount: number;
  inventoryKinds: number;
  onResume: () => void;
  onOpenSettings: () => void;
  onOpenWorldMenu: () => void;
  onReturnToTitle: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  tamedCount,
  inventoryKinds,
  onResume,
  onOpenSettings,
  onOpenWorldMenu,
  onReturnToTitle,
}) => {
  return (
    <div
      className="fixed inset-0 bg-slate-950/80 flex items-center justify-center p-4 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pause-modal-title"
    >
      <div className="bg-slate-900 border border-white/15 rounded-2xl w-full max-w-sm p-6 flex flex-col gap-5 shadow-2xl">
        <div className="text-center border-b border-white/10 pb-3">
          <h2 id="pause-modal-title" className="font-display font-bold text-xl text-white">
            Game Paused
          </h2>
          <p className="text-xs text-slate-400 mt-1 font-mono-num">
            {tamedCount} tamed dragons · {inventoryKinds} item types
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="w-full py-3 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4 fill-slate-950" aria-hidden="true" />
            <span>Resume Game</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Sliders className="w-4 h-4 text-slate-300" aria-hidden="true" />
            <span>Settings & Soundtrack</span>
          </button>

          <button
            type="button"
            onClick={onOpenWorldMenu}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors"
          >
            <Settings className="w-4 h-4 text-slate-300" aria-hidden="true" />
            <span>World & Dragons</span>
          </button>

          <button
            type="button"
            onClick={onReturnToTitle}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-950 hover:bg-slate-800 border border-white/12 text-slate-300 font-semibold text-sm flex items-center justify-center gap-2 transition-colors mt-1"
          >
            <Home className="w-4 h-4 text-slate-400" aria-hidden="true" />
            <span>Back to Title Screen</span>
          </button>
        </div>
      </div>
    </div>
  );
};
