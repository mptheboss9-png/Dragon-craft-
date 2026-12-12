import React from 'react';
import { BLOCK_COLORS } from '../game/types';
import { RESOURCE_META } from '../game/recipes';

export const BlockIcon: React.FC<{ type: string; size?: 'sm' | 'md' | 'lg' }> = ({
  type,
  size = 'sm',
}) => {
  const colors = BLOCK_COLORS[type];
  const meta = RESOURCE_META[type];
  const sizeClasses =
    size === 'sm' ? 'w-8 h-8 scale-75' : size === 'md' ? 'w-10 h-10' : 'w-12 h-12';
  const emojiSize = size === 'sm' ? 'text-lg' : size === 'md' ? 'text-2xl' : 'text-3xl';

  if (!colors) {
    return (
      <span className={`${emojiSize} leading-none select-none`} aria-hidden="true">
        {meta?.icon || '📦'}
      </span>
    );
  }

  if (type === 'fish') {
    return (
      <span className={`${emojiSize} leading-none select-none`} aria-hidden="true">
        🐟
      </span>
    );
  }
  if (type === 'golden_apple') {
    return (
      <span className={`${emojiSize} leading-none select-none`} aria-hidden="true">
        🍎
      </span>
    );
  }

  const svgSize = size === 'sm' ? 'w-7 h-7' : size === 'md' ? 'w-9 h-9' : 'w-11 h-11';

  return (
    <div className={`relative ${svgSize} flex items-center justify-center`} aria-hidden="true">
      <svg viewBox="0 0 32 32" className="w-full h-full drop-shadow-sm">
        <polygon
          points="16,3 28,9.5 16,16 4,9.5"
          fill={colors.top}
          stroke="rgba(0,0,0,0.3)"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <polygon
          points="4,9.5 16,16 16,29 4,22.5"
          fill={colors.left}
          stroke="rgba(0,0,0,0.3)"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <polygon
          points="16,16 28,9.5 28,22.5 16,29"
          fill={colors.right}
          stroke="rgba(0,0,0,0.3)"
          strokeWidth="0.9"
          strokeLinejoin="round"
        />
        <polyline
          points="4.5,9.7 16,16 27.5,9.7"
          fill="none"
          stroke="rgba(255,255,255,0.18)"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
      </svg>
      {colors.hasDetails && (
        <div className="absolute inset-0 flex items-center justify-center text-[10px] pointer-events-none drop-shadow">
          {type === 'diamond_ore' && '💎'}
          {type === 'gold_ore' && '🪙'}
          {type === 'iron_ore' && '⚙️'}
          {type === 'dragon_egg' && '🥚'}
        </div>
      )}
    </div>
  );
};
