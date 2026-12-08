import { useState } from 'react';
import { Hammer, Sparkles, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { CRAFTING_RECIPES, canCraftRecipe, type CraftingRecipe } from '../game/crafting';
import { ITEM_CATALOG, getItemQuantity } from '../game/items';
import { useGameStore } from '../state/useGameStore';

type RecipeFilter = 'all' | CraftingRecipe['category'];

const FILTER_LABELS: Record<RecipeFilter, string> = {
  all: 'Tất Cả',
  potion: 'Thuốc',
  food: 'Ẩm Thực',
  gear: 'Trang Bị & Công Cụ',
};

export function CraftingModal() {
  const { activeModal, activeProfile, setActiveModal, setScreenState, craftItem } = useGameStore();
  const [filter, setFilter] = useState<RecipeFilter>('all');

  if (activeModal !== 'crafting' || !activeProfile) return null;

  const closeCrafting = () => {
    soundEngine.playUiClick();
    setActiveModal('none');
    setScreenState('playing');
  };

  const recipes =
    filter === 'all' ? CRAFTING_RECIPES : CRAFTING_RECIPES.filter((r) => r.category === filter);

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c140f]/78 p-3 sm:p-4">
      <div
        role="dialog"
        aria-label="Bàn Rèn Chế Tạo"
        data-testid="crafting-modal"
        className="w-full max-w-3xl rounded-2xl border border-[#f5e6c4]/30 bg-[#1b2c23] p-4 sm:p-6 shadow-2xl max-h-[88dvh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-[#f5e6c4]/15 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#273e31] text-[#e3b963]">
              <Hammer className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fbf4e4]">
                Bàn Rèn & Chế Tạo Làng Thiên Đường
              </h2>
              <p className="text-xs text-[#b9cdbe]">
                Vàng hiện có:{' '}
                <span className="font-mono-num font-bold text-[#e3b963]">
                  {activeProfile.currency.gold} Vàng
                </span>{' '}
                · Túi đồ: {activeProfile.inventory.length}/{activeProfile.maxInventorySlots} ô
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Đóng Bàn Rèn"
            onClick={closeCrafting}
            className="rounded-lg p-2 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {(['all', 'potion', 'food', 'gear'] as RecipeFilter[]).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                soundEngine.playUiClick();
                setFilter(cat);
              }}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                filter === cat
                  ? 'border-[#ffe8ad] bg-[#e3b963] text-[#1f261e]'
                  : 'border-transparent bg-[#15231b] text-[#b9cdbe] hover:bg-[#22372b]'
              }`}
            >
              {FILTER_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="mt-3.5 flex-1 overflow-y-auto cozy-scroll pr-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {recipes.map((recipe) => {
            const outTpl = ITEM_CATALOG[recipe.outputItemId];
            if (!outTpl) return null;
            const craftable = canCraftRecipe(activeProfile, recipe.id);
            const hasEnoughGold = activeProfile.currency.gold >= recipe.goldCost;

            return (
              <div
                key={recipe.id}
                className={`flex flex-col justify-between rounded-xl border p-3.5 ${
                  craftable
                    ? 'border-[#62c48c]/45 bg-[#16271d]'
                    : 'border-[#f5e6c4]/15 bg-[#142019]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-bold text-[#fbf4e4]">
                        {outTpl.name}{' '}
                        {recipe.outputQty > 1 && (
                          <span className="font-mono-num text-[#e3b963]">x{recipe.outputQty}</span>
                        )}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#b9cdbe] leading-relaxed">
                        {outTpl.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-2.5 space-y-1 rounded-lg bg-[#101913] p-2.5 text-xs">
                    {recipe.ingredients.map((ing) => {
                      const ingName = ITEM_CATALOG[ing.itemId]?.name ?? ing.itemId;
                      const owned = getItemQuantity(activeProfile.inventory, ing.itemId);
                      const ok = owned >= ing.quantity;
                      return (
                        <div key={ing.itemId} className="flex items-center justify-between">
                          <span className="text-[#cde0d1]">{ingName}</span>
                          <span
                            className={`font-mono-num font-semibold ${
                              ok ? 'text-[#7ef5a8]' : 'text-[#f29182]'
                            }`}
                          >
                            {owned}/{ing.quantity}
                          </span>
                        </div>
                      );
                    })}
                    <div className="flex items-center justify-between border-t border-[#f5e6c4]/10 pt-1 mt-1">
                      <span className="text-[#d8c499]">Phí rèn</span>
                      <span
                        className={`font-mono-num font-semibold ${
                          hasEnoughGold ? 'text-[#e3b963]' : 'text-[#f29182]'
                        }`}
                      >
                        {recipe.goldCost} Vàng
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!craftable}
                  data-testid={`craft-btn-${recipe.id}`}
                  onClick={() => craftItem(recipe.id)}
                  className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-colors ${
                    craftable
                      ? 'bg-[#62c48c] text-[#14221a] hover:bg-[#76d39d]'
                      : 'bg-[#23362b] text-[#7a9082] cursor-not-allowed'
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{craftable ? 'Chế Tạo' : 'Thiếu Nguyên Liệu'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
