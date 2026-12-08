import { useRef, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Play,
  RotateCcw,
  Trash2,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { exportProfileToJson } from '../db/database';
import { MAX_PROFILES } from '../db/saveValidation';
import { useGameStore } from '../state/useGameStore';
import type { SaveProfile } from '../types/game';
import { ZONE_METADATA } from '../world/npcs';

export function ProfileModal() {
  const {
    activeModal,
    profiles,
    activeProfile,
    setActiveModal,
    selectAndPlayProfile,
    createAndPlayProfile,
    renameProfile,
    deleteProfile,
    importProfile,
    restoreBackupForProfile,
    showToast,
  } = useGameStore();

  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [importTargetId, setImportTargetId] = useState<string | undefined>(undefined);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (activeModal !== 'profiles') return null;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    try {
      soundEngine.unlock();
      soundEngine.playUiClick();
      await createAndPlayProfile(newName);
      setNewName('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể tạo hồ sơ.');
    }
  };

  const handleSaveRename = async (profileId: string) => {
    setErrorMsg(null);
    try {
      soundEngine.playUiClick();
      await renameProfile(profileId, editName);
      setEditingId(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Không thể đổi tên hồ sơ.');
    }
  };

  const handleExport = (profile: SaveProfile) => {
    soundEngine.playUiClick();
    const json = exportProfileToJson(profile);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `elysia-${profile.characterName.toLowerCase().replace(/\s+/g, '-')}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast(`Đã xuất tệp lưu cho ${profile.characterName}.`, 'info');
  };

  const triggerImportFile = (overwriteId?: string) => {
    setErrorMsg(null);
    setImportTargetId(overwriteId);
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      await importProfile(text, importTargetId);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Nhập thất bại: tệp lưu không hợp lệ.');
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-[#0c140f]/75 p-4">
      <div
        role="dialog"
        aria-label="Hồ Sơ Lữ Khách Cục Bộ"
        className="w-full max-w-2xl rounded-2xl border border-[#f5e6c4]/30 bg-[#1b2c23] p-5 sm:p-6 shadow-2xl max-h-[90vh] flex flex-col"
      >
        <div className="flex items-center justify-between gap-4 border-b border-[#f5e6c4]/15 pb-3.5">
          <div>
            <h2 className="font-display text-2xl font-bold text-[#fbf4e4]">Hồ Sơ Lưu Cục Bộ</h2>
            <p className="text-xs text-[#b9cdbe]">
              Lưu trực tiếp trên trình duyệt qua IndexedDB · Tối đa {MAX_PROFILES} nhân vật
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng Hồ Sơ"
            onClick={() => setActiveModal('none')}
            className="rounded-lg p-2 text-[#b9cdbe] hover:bg-[#274033] hover:text-[#fbf4e4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          onChange={handleFileChange}
          className="hidden"
        />

        {errorMsg && (
          <div className="mt-3 rounded-xl border border-[#f29182]/40 bg-[#4a2220] px-3.5 py-2.5 text-xs font-medium text-[#ffd8d1]">
            {errorMsg}
          </div>
        )}

        <div className="mt-4 flex-1 space-y-3 overflow-y-auto cozy-scroll pr-1">
          {profiles.length === 0 ? (
            <div className="rounded-xl border border-[#f5e6c4]/15 bg-[#15231b] p-5 text-center">
              <p className="text-sm text-[#dce5dc]">
                Chưa có hồ sơ nhân vật nào. Hãy tạo mới bên dưới hoặc nhập tệp JSON Elysia.
              </p>
            </div>
          ) : (
            profiles.map((prof) => {
              const isSelected = activeProfile?.profileId === prof.profileId;
              const isEditing = editingId === prof.profileId;
              const isConfirmingDelete = confirmDeleteId === prof.profileId;
              const zoneName = ZONE_METADATA[prof.worldProgress.currentZone].name;

              return (
                <div
                  key={prof.profileId}
                  className={`rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? 'border-[#e3b963]/65 bg-[#23392d]'
                      : 'border-[#f5e6c4]/15 bg-[#16251d]'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      {isEditing ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={20}
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            aria-label={`Đổi tên ${prof.characterName}`}
                            className="w-44 rounded-lg border border-[#f5e6c4]/30 bg-[#121e17] px-2.5 py-1.5 text-sm text-[#fbf7ee] focus:border-[#e3b963] focus:outline-none"
                          />
                          <button
                            type="button"
                            aria-label="Lưu tên mới"
                            onClick={() => void handleSaveRename(prof.profileId)}
                            className="rounded-lg bg-[#e3b963] p-1.5 text-[#1f261e]"
                          >
                            <Check className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            aria-label="Hủy đổi tên"
                            onClick={() => setEditingId(null)}
                            className="rounded-lg bg-[#274033] p-1.5 text-[#dce5dc]"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2">
                            <span className="font-display text-lg font-bold text-[#fbf4e4]">
                              {prof.characterName}
                            </span>
                            <span className="font-mono-num text-xs text-[#e3b963]">
                              Cấp {prof.characterLevel}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-[#b9cdbe]">
                            <span>{zoneName}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono-num">{prof.currency.gold} Vàng</span>
                            <span aria-hidden="true">·</span>
                            <span>Đã lưu {new Date(prof.lastSavedAt).toLocaleString('vi-VN')}</span>
                          </div>
                        </>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          soundEngine.unlock();
                          soundEngine.playUiClick();
                          void selectAndPlayProfile(prof.profileId);
                        }}
                        className="flex items-center gap-1.5 rounded-lg bg-[#e3b963] px-3 py-1.5 text-xs font-bold text-[#1f261e] hover:bg-[#ecc779] whitespace-nowrap"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Chơi</span>
                      </button>

                      <button
                        type="button"
                        aria-label={`Đổi tên ${prof.characterName}`}
                        title="Đổi tên"
                        onClick={() => {
                          setEditingId(prof.profileId);
                          setEditName(prof.characterName);
                        }}
                        className="rounded-lg border border-[#f5e6c4]/20 bg-[#253b30] p-1.5 text-[#dce5dc] hover:bg-[#314e40]"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        aria-label={`Xuất ${prof.characterName}`}
                        title="Xuất Save JSON"
                        onClick={() => handleExport(prof)}
                        className="rounded-lg border border-[#f5e6c4]/20 bg-[#253b30] p-1.5 text-[#dce5dc] hover:bg-[#314e40]"
                      >
                        <Download className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        aria-label={`Khôi phục sao lưu cho ${prof.characterName}`}
                        title="Khôi phục bản sao lưu"
                        onClick={() => {
                          setErrorMsg(null);
                          void restoreBackupForProfile(prof.profileId).catch((err) => {
                            setErrorMsg(
                              err instanceof Error ? err.message : 'Khôi phục thất bại.'
                            );
                          });
                        }}
                        className="rounded-lg border border-[#f5e6c4]/20 bg-[#253b30] p-1.5 text-[#dce5dc] hover:bg-[#314e40]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>

                      {isConfirmingDelete ? (
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(null);
                            void deleteProfile(prof.profileId);
                          }}
                          className="rounded-lg bg-[#d95b4c] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-[#e56c5d] whitespace-nowrap"
                        >
                          Xác nhận xóa
                        </button>
                      ) : (
                        <button
                          type="button"
                          aria-label={`Xóa ${prof.characterName}`}
                          title="Xóa hồ sơ"
                          onClick={() => setConfirmDeleteId(prof.profileId)}
                          className="rounded-lg border border-[#f29182]/30 bg-[#3d2322] p-1.5 text-[#f29182] hover:bg-[#522d2b]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="mt-4 border-t border-[#f5e6c4]/15 pt-4 space-y-3">
          {profiles.length < MAX_PROFILES && (
            <form onSubmit={handleCreate} className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                maxLength={20}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Tên nhân vật mới (2-20 ký tự)"
                aria-label="Tên nhân vật mới"
                className="flex-1 rounded-xl border border-[#f5e6c4]/25 bg-[#121e17] px-3.5 py-2 text-sm text-[#fbf7ee] placeholder-[#7e9686] focus:border-[#e3b963] focus:outline-none"
              />
              <button
                type="submit"
                className="flex items-center justify-center gap-2 rounded-xl bg-[#62c48c] px-4 py-2 text-sm font-bold text-[#14221a] hover:bg-[#76d39d] whitespace-nowrap"
              >
                <UserPlus className="h-4 w-4" />
                <span>Tạo Hồ Sơ</span>
              </button>
            </form>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => triggerImportFile(undefined)}
              className="flex items-center gap-2 rounded-xl border border-[#f5e6c4]/25 bg-[#253b30] px-3.5 py-2 text-xs font-semibold text-[#f5eedc] hover:bg-[#314e40] whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5 text-[#e3b963]" />
              <span>Nhập Tệp Lưu JSON</span>
            </button>

            {activeProfile && (
              <button
                type="button"
                onClick={() => triggerImportFile(activeProfile.profileId)}
                className="text-xs font-medium text-[#b9cdbe] hover:text-[#fbf4e4] underline"
              >
                Ghi đè ô đang chơi ({activeProfile.characterName}) từ JSON
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
