import React, { useState } from 'react';
import { Backpack, Search, Shield, Sparkles, X } from 'lucide-react';
import { DragonData, ItemCategory } from '../game/types';
import { RESOURCE_META } from '../game/recipes';
import { getInventoryEntries } from '../game/rules';
import { BlockIcon } from './BlockIcon';

interface InventoryModalProps {
  inventory: Record<string, number>;
  hotbar: string[];
  activeSlot: number;
  tamedDragons: DragonData[];
  onSelectHotbarSlot: (slotIndex: number) => void;
  onAssignToHotbar: (slotIndex: number, itemId: string) => void;
  onUsePotion: (potionId: string) => void;
  onEquipSaddle: (dragonId: string, itemId: 'dragon_saddle' | 'royal_saddle') => void;
  onEquipArmor: (
    dragonId: string,
    itemId: 'iron_dragon_armor' | 'diamond_dragon_armor' | 'ender_dragon_armor'
  ) => void;
  onOpenCrafting: () => void;
  onClose: () => void;
}

const CATEGORIES: { id: ItemCategory; label: string }[] = [
  { id: 'all', label: 'All Items' },
  { id: 'block', label: 'Blocks' },
  { id: 'ore', label: 'Ores' },
  { id: 'gear', label: 'Dragon Gear' },
  { id: 'potion', label: 'Potions' },
];

export const InventoryModal: React.FC<InventoryModalProps> = ({
  inventory,
  hotbar,
  activeSlot,
  tamedDragons,
  onSelectHotbarSlot,
  onAssignToHotbar,
  onUsePotion,
  onEquipSaddle,
  onEquipArmor,
  onOpenCrafting,
  onClose,
}) => {
  const [category, setCategory] = useState<ItemCategory>('all');
  const [search, setSearch] = useState('');
  const [selectedItemId, setSelectedItemId] = useState<string>(() => hotbar[activeSlot] || 'grass');
  const [targetDragonId, setTargetDragonId] = useState<string>(() => tamedDragons[0]?.id || '');

  const entries = getInventoryEntries(inventory, category, search);
  const selectedMeta = RESOURCE_META[selectedItemId] || RESOURCE_META.grass;
  const selectedQty = inventory[selectedItemId] || 0;
  const resolvedDragonId = tamedDragons.some((d) => d.id === targetDragonId)
    ? targetDragonId
    : tamedDragons[0]?.id || '';

  const isPotion = selectedMeta.category === 'potion';
  const isSaddle = selectedItemId === 'dragon_saddle' || selectedItemId === 'royal_saddle';
  const isArmor =
    selectedItemId === 'iron_dragon_armor' ||
    selectedItemId === 'diamond_dragon_armor' ||
    selectedItemId === 'ender_dragon_armor';

  const totalItems = (Object.values(inventory) as number[]).reduce(
    (acc, qty) => acc + Math.max(0, qty),
    0
  );

  return (
    <div
      className="fixed inset-0 bg-slate-950/82 flex items-center justify-center p-4 z-50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inventory-modal-title"
    >
      <div className="bg-slate-900 border border-white/15 rounded-2xl w-full max-w-4xl p-4 sm:p-6 flex flex-col gap-3.5 sm:gap-5 shadow-2xl max-h-[92vh]">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <Backpack className="w-5 h-5 text-amber-400" aria-hidden="true" />
            <div>
              <h2 id="inventory-modal-title" className="font-display font-semibold text-base sm:text-lg text-white">
                Adventurer Inventory
              </h2>
              <p className="text-xs text-slate-400 font-mono-num">
                {entries.length} item types · {totalItems} total items
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenCrafting}
              className="px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-xs font-semibold text-white transition-colors"
            >
              Open Crafting (C)
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Inventory"
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Category Filter Tabs + Search */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
          <div className="flex items-center gap-0.5 sm:gap-1 p-1 bg-slate-950 rounded-lg border border-white/10 overflow-x-auto max-w-full w-full sm:w-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-2 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  category === cat.id
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="relative min-w-[180px] flex-1 max-w-full sm:max-w-xs">
            <label htmlFor="inventory-search" className="sr-only">
              Search inventory items
            </label>
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="inventory-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter items..."
              className="w-full pl-8 pr-3 py-1.5 bg-slate-950 border border-white/10 rounded-lg text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
            />
          </div>
        </div>

        {/* Main Split: Backpack Grid + Selected Item Details */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-5 overflow-y-auto md:overflow-hidden min-h-0 flex-1 pr-0.5">
          <div className="md:col-span-7 md:overflow-y-auto md:max-h-[47vh] pr-1">
            {entries.length === 0 ? (
              <div className="p-8 bg-slate-950/60 border border-white/10 rounded-xl text-center text-xs text-slate-400">
                No items match this filter. Mine blocks in the world or craft gear to fill your pack.
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {entries.map((entry) => {
                  const isSelected = selectedItemId === entry.id;
                  const onHotbar = hotbar.includes(entry.id);
                  return (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={() => setSelectedItemId(entry.id)}
                      aria-label={`${entry.name} (${entry.count})`}
                      className={`relative p-2.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-colors text-center ${
                        isSelected
                          ? 'bg-amber-500/15 border-amber-400'
                          : 'bg-slate-950/75 border-white/10 hover:bg-slate-800/80'
                      }`}
                    >
                      <div className="h-9 flex items-center justify-center">
                        <BlockIcon type={entry.id} size="md" />
                      </div>
                      <span className="text-[11px] font-medium text-slate-100 line-clamp-1">
                        {entry.name}
                      </span>
                      <span className="font-mono-num text-[11px] text-slate-400">
                        ×{entry.count}
                      </span>
                      {onHotbar && (
                        <span className="absolute top-1.5 right-1.5 text-[9px] font-mono-num text-amber-300">
                          #{hotbar.indexOf(entry.id) + 1 === 10 ? 0 : hotbar.indexOf(entry.id) + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Item Inspector & Actions */}
          <div className="md:col-span-5 bg-slate-950/80 border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-slate-900 border border-white/10 flex items-center justify-center shrink-0">
                  <BlockIcon type={selectedItemId} size="md" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-display font-semibold text-base text-white truncate">
                    {selectedMeta.name}
                  </h3>
                  <p className="text-xs text-slate-400 capitalize">
                    {selectedMeta.category} · <span className="font-mono-num">×{selectedQty} owned</span>
                  </p>
                </div>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {selectedMeta.description || 'Resource stored in your adventurer pack.'}
              </p>

              {/* Assign to Hotbar Slot */}
              <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                <span className="text-xs font-medium text-slate-400">
                  Assign to Hotbar Slot (or click slot {activeSlot + 1})
                </span>
                <button
                  type="button"
                  onClick={() => onAssignToHotbar(activeSlot, selectedItemId)}
                  className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs transition-colors"
                >
                  Equip to Active Slot ({activeSlot + 1 === 10 ? 0 : activeSlot + 1})
                </button>
              </div>

              {/* Potion Quick Use */}
              {isPotion && selectedQty > 0 && (
                <button
                  type="button"
                  onClick={() => onUsePotion(selectedItemId)}
                  className="w-full py-2 px-3 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Drink {selectedMeta.name}</span>
                </button>
              )}

              {/* Saddle / Armor Quick Equip */}
              {(isSaddle || isArmor) && selectedQty > 0 && (
                <div className="flex flex-col gap-2 pt-2 border-t border-white/10">
                  {tamedDragons.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Tame a dragon with Raw Salmon (F) to equip saddles and armor.
                    </p>
                  ) : (
                    <>
                      <label htmlFor="dragon-equip-select" className="text-xs font-medium text-slate-400">
                        Equip onto Tamed Dragon
                      </label>
                      <select
                        id="dragon-equip-select"
                        value={resolvedDragonId}
                        onChange={(e) => setTargetDragonId(e.target.value)}
                        className="w-full px-3 py-1.5 bg-slate-900 border border-white/15 rounded-lg text-xs text-white"
                      >
                        {tamedDragons.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.name} ({d.type} · {d.health}/{d.maxHealth} HP)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => {
                          if (!resolvedDragonId) return;
                          if (isSaddle) {
                            onEquipSaddle(
                              resolvedDragonId,
                              selectedItemId as 'dragon_saddle' | 'royal_saddle'
                            );
                          } else {
                            onEquipArmor(
                              resolvedDragonId,
                              selectedItemId as
                                | 'iron_dragon_armor'
                                | 'diamond_dragon_armor'
                                | 'ender_dragon_armor'
                            );
                          }
                        }}
                        className="w-full py-2 px-3 rounded-lg bg-sky-600 hover:bg-sky-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors"
                      >
                        <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Equip onto Dragon</span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Customizable 10-Slot Hotbar Row */}
        <div className="border-t border-white/10 pt-3 flex flex-col gap-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active Hotbar Loadout (Click a slot to select or assign {selectedMeta.name})</span>
            <span className="font-mono-num">Keys 1–0</span>
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5">
            {hotbar.map((itemId, idx) => {
              const meta = RESOURCE_META[itemId];
              const qty = inventory[itemId] || 0;
              const isSlotActive = activeSlot === idx;
              return (
                <button
                  key={`${idx}-${itemId}`}
                  type="button"
                  onClick={() => {
                    onSelectHotbarSlot(idx);
                    onAssignToHotbar(idx, selectedItemId);
                  }}
                  aria-label={`Hotbar slot ${idx + 1}: ${meta?.name || itemId} (${qty})`}
                  className={`relative h-14 rounded-xl border flex flex-col items-center justify-center transition-colors ${
                    isSlotActive
                      ? 'bg-amber-500/20 border-amber-400'
                      : 'bg-slate-950 border-white/10 hover:border-white/30'
                  }`}
                >
                  <BlockIcon type={itemId} size="sm" />
                  <span className="font-mono-num absolute top-1 left-1.5 text-[9px] text-slate-400">
                    {idx + 1 === 10 ? 0 : idx + 1}
                  </span>
                  <span className="font-mono-num absolute bottom-1 right-1.5 text-[10px] text-slate-300">
                    {qty}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
