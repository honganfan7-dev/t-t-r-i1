import type { SkillId, ZoneId } from '../types/game';
import { SKILL_DEFINITIONS } from './combatMath';
import { MONSTER_ARCHETYPES, type MonsterRuntime, isInsideHavenSafeZone } from './monsters';

export const AUTO_COMBAT_SCAN_RADIUS = 12.0;

export interface AutoCombatInput {
  playerX: number;
  playerZ: number;
  playerHp: number;
  playerMaxHp: number;
  playerMp: number;
  currentZone: ZoneId;
  isNight: boolean;
  monsters: readonly MonsterRuntime[];
  unlockedSkillIds: readonly SkillId[];
  skillCooldowns: Readonly<Record<SkillId, number>>;
  basicAttackCooldown: number;
  waterShieldRemaining: number;
  dodgeCooldown: number;
  preferredTargetId: string | null;
}

export type AutoCombatActionKind =
  | 'idle'
  | 'approach'
  | 'kite'
  | 'basic_attack'
  | 'cast_skill'
  | 'dodge';

export interface AutoCombatDecision {
  action: AutoCombatActionKind;
  targetId: string | null;
  skillId?: SkillId;
  moveX: number;
  moveZ: number;
  statusLabel: string;
}

export function decideAutoCombatAction(input: AutoCombatInput): AutoCombatDecision {
  const {
    playerX,
    playerZ,
    playerHp,
    playerMaxHp,
    playerMp,
    currentZone,
    isNight,
    monsters,
    unlockedSkillIds,
    skillCooldowns,
    basicAttackCooldown,
    waterShieldRemaining,
    dodgeCooldown,
    preferredTargetId,
  } = input;

  const unlockedSet = new Set<SkillId>(unlockedSkillIds);
  const canCast = (id: SkillId): boolean =>
    unlockedSet.has(id) &&
    (skillCooldowns[id] ?? 0) <= 0 &&
    playerMp >= SKILL_DEFINITIONS[id].manaCost;

  // Scan active monsters within 12m (honoring night-only spawning and Haven safe zone)
  const candidates: { monster: MonsterRuntime; dist: number }[] = [];
  for (const m of monsters) {
    if (m.state === 'death' || m.state === 'respawn' || m.hp <= 0) continue;
    if (m.nightOnly && !isNight) continue;
    if (currentZone === 'haven' && isInsideHavenSafeZone(m.x, m.z)) continue;
    const dist = Math.hypot(m.x - playerX, m.z - playerZ);
    if (dist <= AUTO_COMBAT_SCAN_RADIUS) {
      candidates.push({ monster: m, dist });
    }
  }

  if (candidates.length === 0) {
    return {
      action: 'idle',
      targetId: null,
      moveX: 0,
      moveZ: 0,
      statusLabel: 'Quét Quái (12m)',
    };
  }

  candidates.sort((a, b) => a.dist - b.dist);
  const preferred = preferredTargetId
    ? candidates.find((c) => c.monster.id === preferredTargetId)
    : undefined;
  const chosen = preferred ?? candidates[0];
  const target = chosen.monster;
  const dist = chosen.dist;

  // 1. Reactive Dodge / Wind Dash when any nearby monster is winding up an attack aimed at player
  const threateningAttacker = candidates.find(({ monster, dist: d }) => {
    if (monster.state !== 'attack' || !monster.didTriggerWindup || monster.didExecuteAttack) {
      return false;
    }
    const arch = MONSTER_ARCHETYPES[monster.kind];
    const dangerRadius = arch.attackRange + 1.85;
    return d <= dangerRadius;
  });

  if (threateningAttacker) {
    const m = threateningAttacker.monster;
    const awayX = playerX - m.x;
    const awayZ = playerZ - m.z;
    const len = Math.hypot(awayX, awayZ) || 1;
    // Slight perpendicular strafe blended with retreat so player skirts projectile/cone cleanly
    const dirX = (awayX / len) * 0.72 + (-awayZ / len) * 0.69;
    const dirZ = (awayZ / len) * 0.72 + (awayX / len) * 0.69;
    const norm = Math.hypot(dirX, dirZ) || 1;

    if (canCast('wind_dash')) {
      return {
        action: 'cast_skill',
        targetId: m.id,
        skillId: 'wind_dash',
        moveX: dirX / norm,
        moveZ: dirZ / norm,
        statusLabel: 'Né Lướt Gió',
      };
    }
    if (dodgeCooldown <= 0) {
      return {
        action: 'dodge',
        targetId: m.id,
        moveX: dirX / norm,
        moveZ: dirZ / norm,
        statusLabel: 'Né Đòn AI',
      };
    }
  }

  // 2. Survival Priority: Cast Water Shield when HP < 40%
  const hpRatio = playerMaxHp > 0 ? playerHp / playerMaxHp : 1;
  if (hpRatio < 0.4 && waterShieldRemaining <= 0 && canCast('water_shield')) {
    return {
      action: 'cast_skill',
      targetId: target.id,
      skillId: 'water_shield',
      moveX: 0,
      moveZ: 0,
      statusLabel: 'Khiên Nước (<40% HP)',
    };
  }

  // 3. Offensive Skill: Fireball when ready & MP suffices within 11m
  if (dist <= 11.0 && canCast('fireball')) {
    return {
      action: 'cast_skill',
      targetId: target.id,
      skillId: 'fireball',
      moveX: 0,
      moveZ: 0,
      statusLabel: 'Thi Triển Cầu Lửa',
    };
  }

  // 4. Optional AoE skills if unlocked & off cooldown
  if (dist <= 7.5 && canCast('chain_lightning')) {
    return {
      action: 'cast_skill',
      targetId: target.id,
      skillId: 'chain_lightning',
      moveX: 0,
      moveZ: 0,
      statusLabel: 'Tung Chuỗi Sét',
    };
  }

  // 5. Combat spacing & Basic Attack
  const dx = target.x - playerX;
  const dz = target.z - playerZ;
  const len = Math.hypot(dx, dz) || 1;
  const nx = dx / len;
  const nz = dz / len;

  if (dist > 2.85) {
    return {
      action: 'approach',
      targetId: target.id,
      moveX: nx,
      moveZ: nz,
      statusLabel: 'Áp Sát Mục Tiêu',
    };
  }

  if (basicAttackCooldown <= 0) {
    return {
      action: 'basic_attack',
      targetId: target.id,
      moveX: dist > 2.2 ? nx * 0.45 : 0,
      moveZ: dist > 2.2 ? nz * 0.45 : 0,
      statusLabel: 'Đánh Thường',
    };
  }

  // Subtle kite while waiting basic attack cooldown if monster is hugging too tightly
  if (dist < 1.35) {
    return {
      action: 'kite',
      targetId: target.id,
      moveX: -nx * 0.65,
      moveZ: -nz * 0.65,
      statusLabel: 'Giữ Cự Ly',
    };
  }

  return {
    action: 'approach',
    targetId: target.id,
    moveX: 0,
    moveZ: 0,
    statusLabel: 'Sẵn Sàng Ra Đòn',
  };
}
