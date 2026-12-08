import Dexie, { type Table } from 'dexie';
import type { SaveProfile, UISettings } from '../types/game';
import {
  MAX_PROFILES,
  createNewProfile,
  generateProfileId,
  sanitizeCharacterName,
  validateAndMigrateSaveData,
} from './saveValidation';

export interface ProfileBackupRecord {
  profileId: string;
  backedUpAt: number;
  data: SaveProfile;
}

class ElysiaDatabase extends Dexie {
  profiles!: Table<SaveProfile, string>;
  backups!: Table<ProfileBackupRecord, string>;

  constructor() {
    super('ElysiaLittleWorldDB');
    this.version(1).stores({
      profiles: 'profileId, characterName, lastSavedAt',
      backups: 'profileId, backedUpAt',
    });
  }
}

export const db = new ElysiaDatabase();

const UI_SETTINGS_STORAGE_KEY = 'elysia_ui_settings_v1';
const ACTIVE_PROFILE_STORAGE_KEY = 'elysia_active_profile_id_v1';

export const DEFAULT_UI_SETTINGS: UISettings = {
  quality: 'high',
  vfxQuality: 'high',
  cameraShake: true,
  screenEffects: true,
  masterVolume: 0.7,
  musicVolume: 0.55,
  sfxVolume: 0.8,
  muted: false,
  cameraZoom: 1.0,
  showControlsHint: true,
};

export function loadUISettings(): UISettings {
  try {
    const raw = localStorage.getItem(UI_SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_UI_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<UISettings>;
    const validQuality =
      parsed.quality === 'low' || parsed.quality === 'medium' || parsed.quality === 'high'
        ? parsed.quality
        : DEFAULT_UI_SETTINGS.quality;
    return {
      quality: validQuality,
      vfxQuality:
        parsed.vfxQuality === 'low' ||
        parsed.vfxQuality === 'medium' ||
        parsed.vfxQuality === 'high'
          ? parsed.vfxQuality
          : validQuality,
      cameraShake:
        typeof parsed.cameraShake === 'boolean'
          ? parsed.cameraShake
          : DEFAULT_UI_SETTINGS.cameraShake,
      screenEffects:
        typeof parsed.screenEffects === 'boolean'
          ? parsed.screenEffects
          : DEFAULT_UI_SETTINGS.screenEffects,
      masterVolume:
        typeof parsed.masterVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.masterVolume))
          : DEFAULT_UI_SETTINGS.masterVolume,
      musicVolume:
        typeof parsed.musicVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.musicVolume))
          : DEFAULT_UI_SETTINGS.musicVolume,
      sfxVolume:
        typeof parsed.sfxVolume === 'number'
          ? Math.max(0, Math.min(1, parsed.sfxVolume))
          : DEFAULT_UI_SETTINGS.sfxVolume,
      muted: typeof parsed.muted === 'boolean' ? parsed.muted : DEFAULT_UI_SETTINGS.muted,
      cameraZoom:
        typeof parsed.cameraZoom === 'number'
          ? Math.max(0.65, Math.min(1.5, parsed.cameraZoom))
          : DEFAULT_UI_SETTINGS.cameraZoom,
      showControlsHint:
        typeof parsed.showControlsHint === 'boolean'
          ? parsed.showControlsHint
          : DEFAULT_UI_SETTINGS.showControlsHint,
    };
  } catch {
    return { ...DEFAULT_UI_SETTINGS };
  }
}

export function saveUISettings(settings: UISettings): void {
  try {
    localStorage.setItem(UI_SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function getLastActiveProfileId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_PROFILE_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setLastActiveProfileId(profileId: string | null): void {
  try {
    if (profileId) {
      localStorage.setItem(ACTIVE_PROFILE_STORAGE_KEY, profileId);
    } else {
      localStorage.removeItem(ACTIVE_PROFILE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function listProfiles(): Promise<SaveProfile[]> {
  const rows = await db.profiles.orderBy('lastSavedAt').reverse().toArray();
  return rows;
}

export async function getProfile(profileId: string): Promise<SaveProfile | undefined> {
  return db.profiles.get(profileId);
}

export async function createLocalProfile(name: string): Promise<SaveProfile> {
  const existing = await db.profiles.count();
  if (existing >= MAX_PROFILES) {
    throw new Error(`Đã đạt giới hạn ${MAX_PROFILES} hồ sơ. Hãy xóa bớt 1 hồ sơ để tạo mới.`);
  }
  const profile = createNewProfile(name);
  await db.profiles.put(profile);
  await db.backups.put({
    profileId: profile.profileId,
    backedUpAt: profile.createdAt,
    data: profile,
  });
  setLastActiveProfileId(profile.profileId);
  return profile;
}

export async function saveProfileData(profile: SaveProfile): Promise<SaveProfile> {
  const updated: SaveProfile = {
    ...profile,
    lastSavedAt: Date.now(),
  };
  await db.profiles.put(updated);
  return updated;
}

export async function renameLocalProfile(profileId: string, newName: string): Promise<SaveProfile> {
  const existing = await db.profiles.get(profileId);
  if (!existing) {
    throw new Error('Không tìm thấy hồ sơ.');
  }
  const cleanName = sanitizeCharacterName(newName);
  if (cleanName.length < 2) {
    throw new Error('Tên nhân vật phải có từ 2 đến 20 ký tự.');
  }
  const updated: SaveProfile = {
    ...existing,
    characterName: cleanName,
    lastSavedAt: Date.now(),
  };
  await db.profiles.put(updated);
  return updated;
}

export async function deleteLocalProfile(profileId: string): Promise<void> {
  await db.profiles.delete(profileId);
  await db.backups.delete(profileId);
  if (getLastActiveProfileId() === profileId) {
    setLastActiveProfileId(null);
  }
}

export async function createProfileBackup(profile: SaveProfile): Promise<ProfileBackupRecord> {
  const record: ProfileBackupRecord = {
    profileId: profile.profileId,
    backedUpAt: Date.now(),
    data: JSON.parse(JSON.stringify(profile)) as SaveProfile,
  };
  await db.backups.put(record);
  return record;
}

export async function getProfileBackup(profileId: string): Promise<ProfileBackupRecord | undefined> {
  return db.backups.get(profileId);
}

export async function restoreProfileBackup(profileId: string): Promise<SaveProfile> {
  const backup = await db.backups.get(profileId);
  if (!backup) {
    throw new Error('Không tìm thấy bản sao lưu cho hồ sơ này.');
  }
  const validation = validateAndMigrateSaveData(backup.data);
  if (!validation.ok) {
    throw new Error(`Bản sao lưu bị lỗi: ${validation.error}`);
  }
  const restored: SaveProfile = {
    ...validation.profile,
    lastSavedAt: Date.now(),
  };
  await db.profiles.put(restored);
  return restored;
}

export function exportProfileToJson(profile: SaveProfile): string {
  return JSON.stringify(profile, null, 2);
}

export async function importProfileFromJson(
  jsonText: string,
  overwriteProfileId?: string
): Promise<{ profile: SaveProfile; replaced: boolean }> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error('Tệp được chọn không phải JSON hợp lệ.');
  }

  // Validate completely BEFORE touching IndexedDB!
  const validation = validateAndMigrateSaveData(parsed);
  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const candidate = validation.profile;
  const now = Date.now();

  if (overwriteProfileId) {
    const existing = await db.profiles.get(overwriteProfileId);
    if (existing) {
      // Save a backup before overwriting
      await createProfileBackup(existing);
    }
    const merged: SaveProfile = {
      ...candidate,
      profileId: overwriteProfileId,
      lastSavedAt: now,
    };
    await db.profiles.put(merged);
    setLastActiveProfileId(merged.profileId);
    return { profile: merged, replaced: true };
  }

  const sameIdExists = await db.profiles.get(candidate.profileId);
  if (sameIdExists) {
    await createProfileBackup(sameIdExists);
    const updated: SaveProfile = {
      ...candidate,
      lastSavedAt: now,
    };
    await db.profiles.put(updated);
    setLastActiveProfileId(updated.profileId);
    return { profile: updated, replaced: true };
  }

  const totalCount = await db.profiles.count();
  if (totalCount >= MAX_PROFILES) {
    throw new Error(
      `Đã đạt giới hạn ${MAX_PROFILES} hồ sơ. Hãy xóa bớt hoặc nhập đè lên ô hiện có.`
    );
  }

  const fresh: SaveProfile = {
    ...candidate,
    profileId: generateProfileId(),
    lastSavedAt: now,
  };
  await db.profiles.put(fresh);
  await createProfileBackup(fresh);
  setLastActiveProfileId(fresh.profileId);
  return { profile: fresh, replaced: false };
}
