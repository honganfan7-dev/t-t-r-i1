import { useEffect } from 'react';
import { useGameStore } from './state/useGameStore';
import { AncientTreeModal } from './ui/AncientTreeModal';
import { CodexModal } from './ui/CodexModal';
import { CraftingModal } from './ui/CraftingModal';
import { DialogueModal } from './ui/DialogueModal';
import { FarmPlotModal } from './ui/FarmPlotModal';
import { FishingModal } from './ui/FishingModal';
import { GameplayHud } from './ui/GameplayHud';
import { InnModal } from './ui/InnModal';
import { InventoryModal } from './ui/InventoryModal';
import { ProfileModal } from './ui/ProfileModal';
import { SettingsModal } from './ui/SettingsModal';
import { ShopModal } from './ui/ShopModal';
import { TitleScreen } from './ui/TitleScreen';
import { WorldCanvas } from './world/WorldCanvas';

export default function App() {
  const { screenState, toast, initApp, setTouchViewport, autosaveSnapshot } = useGameStore();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';
    void initApp(autostart);

    const updateTouchMode = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      const narrow = window.innerWidth < 768;
      setTouchViewport(coarse || narrow);
    };
    updateTouchMode();
    window.addEventListener('resize', updateTouchMode);

    const handleBeforeUnload = () => {
      const st = useGameStore.getState();
      if (st.screenState === 'playing' && st.activeProfile) {
        void autosaveSnapshot(
          st.playerHudPos.x,
          st.playerHudPos.z,
          st.playerHudPos.yaw,
          st.timeOfDay
        );
      }
    };
    window.addEventListener('pagehide', handleBeforeUnload);

    return () => {
      window.removeEventListener('resize', updateTouchMode);
      window.removeEventListener('pagehide', handleBeforeUnload);
    };
  }, [initApp, setTouchViewport, autosaveSnapshot]);

  return (
    <main className="relative h-full w-full overflow-hidden">
      {/* Persistent 3D World Canvas */}
      <WorldCanvas />

      {/* Title Screen or Gameplay HUD */}
      {screenState === 'title' ? <TitleScreen /> : <GameplayHud />}

      {/* Interactive Overlays */}
      <DialogueModal />
      <ProfileModal />
      <SettingsModal />
      <InventoryModal />
      <CraftingModal />
      <ShopModal />
      <FarmPlotModal />
      <AncientTreeModal />
      <InnModal />
      <CodexModal />
      <FishingModal />

      {/* Crisp Non-Blocking Notification Toast (right side, never overlaps boss/target HP) */}
      {toast && (
        <div
          role="status"
          data-testid="game-toast"
          className="fixed top-16 sm:top-[228px] right-3 sm:right-5 z-50 pointer-events-none max-w-[90vw] sm:max-w-sm text-right rounded-xl border border-[#f5e6c4]/35 bg-[#1b2c23]/95 px-4 py-2 text-xs sm:text-sm font-semibold text-[#fbf4e4] shadow-xl"
        >
          {toast.text}
        </div>
      )}
    </main>
  );
}
