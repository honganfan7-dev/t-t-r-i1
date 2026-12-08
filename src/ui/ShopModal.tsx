import { useState } from 'react';
import { Coins, ShoppingBag, Store, X } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { SHOP_OFFERS } from '../game/crafting';
import { ITEM_CATALOG, getItemQuantity } from '../game/items';
import { useGameStore } from '../state/useGameStore';

type ShopTab = 'buy' | 'sell';

export function ShopModal() {
  const { activeModal, activeProfile, setActiveModal, setScreenState, buyShopItem, sellShopItem } =
    useGameStore();
  const [tab, setTab] = useState<ShopTab>('buy');

  if (activeModal !== 'shop' || !activeProfile) return null;

  const closeShop = () => {
    soundEngine.playUiClick();
    setActiveModal('none');
    setScreenState('playing');
  };

  const equipped = activeProfile.equippedItems;
  const sellableItems = activeProfile.inventory.filter((item) => {
    const tpl = ITEM_CATALOG[item.id];
    return Boolean(tpl && (tpl.sellPrice ?? 0) > 0 && item.category !== 'quest');
  });

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c140f]/78 p-3 sm:p-4">
      <div
        role="dialog"
        aria-label="Sạp Hàng Lữ Hành Finn"
        data-testid="shop-modal"
        className="w-full max-w-3xl rounded-2xl border border-[#f5e6c4]/30 bg-[#1b2c23] p-4 sm:p-6 shadow-2xl max-h-[88dvh] flex flex-col"
      >
        <div className="flex items-center justify-between border-b border-[#f5e6c4]/15 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#273e31] text-[#e3b963]">
              <Store className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#fbf4e4]">
                Sạp Hàng Lữ Hành Finn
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
            aria-label="Đóng Sạp Hàng"
            onClick={closeShop}
            className="rounded-lg p-2 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-3.5 grid grid-cols-2 gap-2 rounded-xl bg-[#132018] p-1">
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              setTab('buy');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === 'buy'
                ? 'border-[#ffe8ad] bg-[#e3b963] text-[#1f261e]'
                : 'border-transparent text-[#cde0d1] hover:bg-[#22372b]'
            }`}
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Mua Hàng</span>
          </button>
          <button
            type="button"
            onClick={() => {
              soundEngine.playUiClick();
              setTab('sell');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs sm:text-sm font-semibold transition-colors ${
              tab === 'sell'
                ? 'border-[#ffe8ad] bg-[#e3b963] text-[#1f261e]'
                : 'border-transparent text-[#cde0d1] hover:bg-[#22372b]'
            }`}
          >
            <Coins className="h-4 w-4" />
            <span>Bán Vật Phẩm ({sellableItems.length})</span>
          </button>
        </div>

        <div className="mt-3.5 flex-1 overflow-y-auto cozy-scroll pr-1">
          {tab === 'buy' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SHOP_OFFERS.map((offer) => {
                const tpl = ITEM_CATALOG[offer.itemId];
                if (!tpl) return null;
                const owned = getItemQuantity(activeProfile.inventory, offer.itemId);
                const canBuyOne = activeProfile.currency.gold >= offer.buyPrice;
                const canBuyFive =
                  tpl.stackLimit > 1 && activeProfile.currency.gold >= offer.buyPrice * 5;

                return (
                  <div
                    key={offer.itemId}
                    className="flex flex-col justify-between rounded-xl border border-[#f5e6c4]/15 bg-[#15231b] p-3.5"
                  >
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="text-sm font-bold text-[#fbf4e4]">{tpl.name}</span>
                        <span className="font-mono-num text-xs font-bold text-[#e3b963]">
                          {offer.buyPrice} Vàng
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#b9cdbe] leading-relaxed">{offer.note}</p>
                      <p className="mt-1 text-[11px] text-[#8ca393]">
                        Đang có trong túi: <span className="font-mono-num text-[#dce5dc]">{owned}</span>
                      </p>
                    </div>

                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={!canBuyOne}
                        data-testid={`shop-buy-${offer.itemId}`}
                        onClick={() => buyShopItem(offer.itemId, 1)}
                        className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                          canBuyOne
                            ? 'bg-[#62c48c] text-[#14221a] hover:bg-[#76d39d]'
                            : 'bg-[#23362b] text-[#7a9082] cursor-not-allowed'
                        }`}
                      >
                        Mua x1
                      </button>
                      {tpl.stackLimit > 1 && (
                        <button
                          type="button"
                          disabled={!canBuyFive}
                          onClick={() => buyShopItem(offer.itemId, 5)}
                          className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                            canBuyFive
                              ? 'border border-[#62c48c]/50 bg-[#1e3b2b] text-[#9bf0bc] hover:bg-[#284f39]'
                              : 'bg-[#23362b] text-[#7a9082] cursor-not-allowed'
                          }`}
                        >
                          x5
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'sell' && (
            <>
              {sellableItems.length === 0 ? (
                <div className="rounded-xl border border-[#f5e6c4]/15 bg-[#15231b] p-6 text-center text-sm text-[#b9cdbe]">
                  Không có vật phẩm nào có thể bán lúc này.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {sellableItems.map((item) => {
                    const tpl = ITEM_CATALOG[item.id];
                    const price = tpl?.sellPrice ?? 0;
                    const isEquipped =
                      equipped?.weapon === item.id ||
                      equipped?.charm === item.id ||
                      equipped?.tool === item.id;
                    const maxSellable = isEquipped ? item.quantity - 1 : item.quantity;

                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between rounded-xl border border-[#f5e6c4]/15 bg-[#15231b] p-3.5"
                      >
                        <div>
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="text-sm font-bold text-[#fbf4e4]">
                              {item.name}{' '}
                              <span className="font-mono-num text-xs text-[#b9cdbe]">
                                x{item.quantity}
                              </span>
                            </span>
                            <span className="font-mono-num text-xs font-bold text-[#e3b963]">
                              +{price} Vàng/cái
                            </span>
                          </div>
                          {isEquipped && (
                            <p className="mt-1 text-[11px] text-[#7ce6d8]">
                              Đang trang bị (giữ lại ít nhất 1 bản).
                            </p>
                          )}
                        </div>

                        <div className="mt-3 flex gap-2">
                          <button
                            type="button"
                            disabled={maxSellable <= 0}
                            onClick={() => sellShopItem(item.id, 1)}
                            className={`flex-1 rounded-lg py-1.5 text-xs font-bold ${
                              maxSellable > 0
                                ? 'bg-[#e3b963] text-[#1f261e] hover:bg-[#ecc779]'
                                : 'bg-[#23362b] text-[#7a9082] cursor-not-allowed'
                            }`}
                          >
                            Bán 1
                          </button>
                          {maxSellable > 1 && (
                            <button
                              type="button"
                              onClick={() => sellShopItem(item.id, maxSellable)}
                              className="rounded-lg border border-[#e3b963]/50 bg-[#2e2b1d] px-3 py-1.5 text-xs font-bold text-[#f7e2a3] hover:bg-[#3f3a26]"
                            >
                              Bán ({maxSellable})
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
