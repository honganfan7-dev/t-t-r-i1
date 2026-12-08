import { resolveCircleCollisions, type Collider } from '../engine/physics';
import type {
  ElementType,
  MonsterAIState,
  MonsterAttackType,
  MonsterKind,
  ZoneId,
} from '../types/game';

export interface MonsterDropEntry {
  itemId: string;
  chance: number; // 0..1
  minQty: number;
  maxQty: number;
}

export interface MonsterArchetype {
  kind: MonsterKind;
  name: string;
  level: number;
  maxHp: number;
  atk: number;
  def: number;
  moveSpeed: number;
  detectRange: number;
  leashRange: number;
  attackRange: number;
  attackWindup: number;
  attackCooldown: number;
  respawnTime: number;
  bodyRadius: number;
  expReward: number;
  goldReward: number;
  isBoss: boolean;
  canRetreat: boolean;
  drops: MonsterDropEntry[];
}

export const MONSTER_ARCHETYPES: Record<MonsterKind, MonsterArchetype> = {
  slime: {
    kind: 'slime',
    name: 'Slime Lam Ngọc',
    level: 1,
    maxHp: 58,
    atk: 9,
    def: 2,
    moveSpeed: 2.35,
    detectRange: 8.5,
    leashRange: 14,
    attackRange: 1.65,
    attackWindup: 0.45,
    attackCooldown: 1.65,
    respawnTime: 16,
    bodyRadius: 0.52,
    expReward: 24,
    goldReward: 12,
    isBoss: false,
    canRetreat: false,
    drops: [
      { itemId: 'slime_gel', chance: 0.85, minQty: 1, maxQty: 2 },
      { itemId: 'healing_herb', chance: 0.25, minQty: 1, maxQty: 1 },
    ],
  },
  starlight_slime: {
    kind: 'starlight_slime',
    name: 'Slime Ánh Sao',
    level: 5,
    maxHp: 132,
    atk: 17,
    def: 6,
    moveSpeed: 2.85,
    detectRange: 10.0,
    leashRange: 16,
    attackRange: 2.0,
    attackWindup: 0.48,
    attackCooldown: 1.7,
    respawnTime: 24,
    bodyRadius: 0.58,
    expReward: 68,
    goldReward: 42,
    isBoss: false,
    canRetreat: false,
    drops: [
      { itemId: 'mana_shard', chance: 1.0, minQty: 1, maxQty: 1 },
      { itemId: 'starflower_petal', chance: 0.85, minQty: 1, maxQty: 2 },
      { itemId: 'slime_gel', chance: 0.75, minQty: 1, maxQty: 2 },
    ],
  },
  forest_spirit: {
    kind: 'forest_spirit',
    name: 'Linh Hồn Rừng',
    level: 4,
    maxHp: 112,
    atk: 16,
    def: 5,
    moveSpeed: 3.45,
    detectRange: 10.5,
    leashRange: 17,
    attackRange: 3.4,
    attackWindup: 0.65,
    attackCooldown: 2.1,
    respawnTime: 22,
    bodyRadius: 0.6,
    expReward: 48,
    goldReward: 24,
    isBoss: false,
    canRetreat: true,
    drops: [
      { itemId: 'spirit_bark', chance: 0.85, minQty: 1, maxQty: 2 },
      { itemId: 'magic_herb', chance: 0.45, minQty: 1, maxQty: 1 },
      { itemId: 'whisper_seed', chance: 0.25, minQty: 1, maxQty: 1 },
    ],
  },
  wild_mushroom: {
    kind: 'wild_mushroom',
    name: 'Nấm Hoang Dại',
    level: 3,
    maxHp: 88,
    atk: 14,
    def: 4,
    moveSpeed: 1.55,
    detectRange: 9.5,
    leashRange: 13,
    attackRange: 4.8,
    attackWindup: 0.72,
    attackCooldown: 2.4,
    respawnTime: 20,
    bodyRadius: 0.56,
    expReward: 38,
    goldReward: 18,
    isBoss: false,
    canRetreat: false,
    drops: [
      { itemId: 'spore_dust', chance: 0.85, minQty: 1, maxQty: 2 },
      { itemId: 'mana_potion', chance: 0.25, minQty: 1, maxQty: 1 },
      { itemId: 'whisper_seed', chance: 0.22, minQty: 1, maxQty: 1 },
    ],
  },
  crystal_golem: {
    kind: 'crystal_golem',
    name: 'Người Đá Pha Lê',
    level: 7,
    maxHp: 195,
    atk: 24,
    def: 12,
    moveSpeed: 1.95,
    detectRange: 9.5,
    leashRange: 16,
    attackRange: 2.9,
    attackWindup: 0.78,
    attackCooldown: 2.5,
    respawnTime: 28,
    bodyRadius: 0.92,
    expReward: 82,
    goldReward: 40,
    isBoss: false,
    canRetreat: false,
    drops: [
      { itemId: 'golem_shard', chance: 0.9, minQty: 1, maxQty: 2 },
      { itemId: 'crystal', chance: 0.5, minQty: 1, maxQty: 2 },
    ],
  },
  crystal_guardian: {
    kind: 'crystal_guardian',
    name: 'Hộ Vệ Pha Lê',
    level: 10,
    maxHp: 560,
    atk: 32,
    def: 14,
    moveSpeed: 2.65,
    detectRange: 14.5,
    leashRange: 22,
    attackRange: 3.6,
    attackWindup: 0.82,
    attackCooldown: 2.15,
    respawnTime: 999999,
    bodyRadius: 1.45,
    expReward: 320,
    goldReward: 220,
    isBoss: true,
    canRetreat: false,
    drops: [{ itemId: 'ancient_core', chance: 1.0, minQty: 1, maxQty: 1 }],
  },
};

export interface ZoneMonsterSpawn {
  id: string;
  kind: MonsterKind;
  x: number;
  z: number;
  nightOnly?: boolean;
}

export const ZONE_MONSTER_SPAWNS: Record<ZoneId, ZoneMonsterSpawn[]> = {
  haven: [
    // Gentle Slimes on the far outer meadow well clear of the village safe zone
    { id: 'haven_slime_1', kind: 'slime', x: 17.5, z: -18.0 },
    { id: 'haven_slime_2', kind: 'slime', x: -20.5, z: 16.0 },
    { id: 'haven_slime_3', kind: 'slime', x: 19.0, z: 18.0 },
  ],
  forest: [
    { id: 'forest_slime_1', kind: 'slime', x: -15.5, z: -7.5 },
    { id: 'forest_mushroom_1', kind: 'wild_mushroom', x: -4.0, z: -15.5 },
    { id: 'forest_mushroom_2', kind: 'wild_mushroom', x: 15.0, z: -13.0 },
    { id: 'forest_spirit_1', kind: 'forest_spirit', x: 14.5, z: 2.5 },
    { id: 'forest_spirit_2', kind: 'forest_spirit', x: -9.5, z: 17.5 },
    { id: 'forest_starlight_1', kind: 'starlight_slime', x: 8.5, z: -16.5, nightOnly: true },
    { id: 'forest_starlight_2', kind: 'starlight_slime', x: -14.5, z: 13.5, nightOnly: true },
  ],
  cave: [
    { id: 'cave_golem_1', kind: 'crystal_golem', x: -12.5, z: 9.5 },
    { id: 'cave_golem_2', kind: 'crystal_golem', x: 12.5, z: 11.5 },
    { id: 'cave_boss_guardian', kind: 'crystal_guardian', x: 0, z: -1.5 },
  ],
};

export interface MonsterRuntime {
  id: string;
  kind: MonsterKind;
  spawnX: number;
  spawnZ: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  maxHp: number;
  state: MonsterAIState;
  stateTimer: number;
  attackCooldownTimer: number;
  hitStunTimer: number;
  deathTimer: number;
  respawnTimer: number;
  patrolTargetX: number;
  patrolTargetZ: number;
  aiTickOffset: number;
  aiTickAccum: number;
  // Status & elemental priming
  elementPrime: Exclude<ElementType, 'physical'> | null;
  primeTimer: number;
  burnTimer: number;
  burnTickAccum: number;
  slowTimer: number;
  armorBreakTimer: number;
  nightOnly?: boolean;
  // Boss & special attack state
  bossPhase: 1 | 2;
  pendingAttackType: MonsterAttackType;
  attackDuration: number;
  phaseTransitionTimer: number;
  hitDirX: number;
  hitDirZ: number;
  attackTargetX: number;
  attackTargetZ: number;
  didTriggerWindup: boolean;
  didExecuteAttack: boolean;
}

export interface MonsterAIEvent {
  type:
    | 'windup_telegraph'
    | 'execute_attack'
    | 'boss_phase_2'
    | 'burn_tick'
    | 'respawned';
  monsterId: string;
  kind: MonsterKind;
  attackType?: MonsterAttackType;
  targetX?: number;
  targetZ?: number;
  damage?: number;
}

export function createMonsterRuntime(
  spawn: ZoneMonsterSpawn,
  index: number,
  bossDefeated = false
): MonsterRuntime {
  const arch = MONSTER_ARCHETYPES[spawn.kind];
  const isAlreadyDeadBoss = arch.isBoss && bossDefeated;

  return {
    id: spawn.id,
    kind: spawn.kind,
    spawnX: spawn.x,
    spawnZ: spawn.z,
    x: spawn.x,
    z: spawn.z,
    yaw: (index * 1.4) % (Math.PI * 2),
    hp: isAlreadyDeadBoss ? 0 : arch.maxHp,
    maxHp: arch.maxHp,
    state: isAlreadyDeadBoss ? 'respawn' : 'idle',
    stateTimer: 1.0 + (index % 3) * 0.6,
    attackCooldownTimer: 0,
    hitStunTimer: 0,
    deathTimer: 0,
    respawnTimer: isAlreadyDeadBoss ? arch.respawnTime : 0,
    patrolTargetX: spawn.x,
    patrolTargetZ: spawn.z,
    aiTickOffset: (index % 3) * 0.03,
    aiTickAccum: 0,
    elementPrime: null,
    primeTimer: 0,
    burnTimer: 0,
    burnTickAccum: 0,
    slowTimer: 0,
    armorBreakTimer: 0,
    nightOnly: Boolean(spawn.nightOnly),
    bossPhase: 1,
    pendingAttackType: 'melee',
    attackDuration: arch.attackWindup + 0.22,
    phaseTransitionTimer: 0,
    hitDirX: 0,
    hitDirZ: 1,
    attackTargetX: spawn.x,
    attackTargetZ: spawn.z,
    didTriggerWindup: false,
    didExecuteAttack: false,
  };
}

export const HAVEN_PLAZA_SAFE_RADIUS = 18.5;
export const MIRA_GARDEN_SAFE_CENTER = { x: -11.0, z: 9.2, radius: 6.8 };
export const ANCIENT_TREE_SAFE_CENTER = { x: 0, z: -14.5, radius: 5.5 };
export const FINN_STALL_SAFE_CENTER = { x: 9.5, z: 9.2, radius: 5.0 };

const HAVEN_SAFE_ZONES = [
  { x: 0, z: 0, radius: HAVEN_PLAZA_SAFE_RADIUS },
  MIRA_GARDEN_SAFE_CENTER,
  ANCIENT_TREE_SAFE_CENTER,
  FINN_STALL_SAFE_CENTER,
];

export function isInsideHavenSafeZone(x: number, z: number): boolean {
  for (const zone of HAVEN_SAFE_ZONES) {
    if (Math.hypot(x - zone.x, z - zone.z) <= zone.radius) {
      return true;
    }
  }
  return false;
}

export function stepMonstersAI(
  monsters: MonsterRuntime[],
  playerX: number,
  playerZ: number,
  playerAlive: boolean,
  dt: number,
  colliders: readonly Collider[],
  zoneRadius: number,
  zoneId?: ZoneId,
  isNight = false
): MonsterAIEvent[] {
  const events: MonsterAIEvent[] = [];
  const playerInSafeZone = zoneId === 'haven' && isInsideHavenSafeZone(playerX, playerZ);
  const canTargetPlayer = playerAlive && !playerInSafeZone;

  for (let i = 0; i < monsters.length; i++) {
    const m = monsters[i];
    if (m.nightOnly && !isNight) {
      continue;
    }
    const arch = MONSTER_ARCHETYPES[m.kind];

    // Update elemental timers
    if (m.primeTimer > 0) {
      m.primeTimer -= dt;
      if (m.primeTimer <= 0) {
        m.elementPrime = null;
        m.primeTimer = 0;
      }
    }
    if (m.slowTimer > 0) {
      m.slowTimer = Math.max(0, m.slowTimer - dt);
    }
    if (m.armorBreakTimer > 0) {
      m.armorBreakTimer = Math.max(0, m.armorBreakTimer - dt);
    }
    if (m.burnTimer > 0 && m.state !== 'death' && m.state !== 'respawn') {
      m.burnTimer -= dt;
      m.burnTickAccum += dt;
      if (m.burnTickAccum >= 0.85) {
        m.burnTickAccum = 0;
        events.push({
          type: 'burn_tick',
          monsterId: m.id,
          kind: m.kind,
          damage: Math.max(4, Math.round(m.maxHp * 0.045)),
        });
      }
    }

    if (m.attackCooldownTimer > 0) {
      m.attackCooldownTimer = Math.max(0, m.attackCooldownTimer - dt);
    }

    // Handle Death -> Respawn
    if (m.state === 'death') {
      m.deathTimer -= dt;
      if (m.deathTimer <= 0) {
        m.state = 'respawn';
        m.respawnTimer = arch.respawnTime;
      }
      continue;
    }

    if (m.state === 'respawn') {
      if (!arch.isBoss) {
        m.respawnTimer -= dt;
        if (m.respawnTimer <= 0) {
          m.hp = arch.maxHp;
          m.x = m.spawnX;
          m.z = m.spawnZ;
          m.state = 'idle';
          m.stateTimer = 1.2;
          m.elementPrime = null;
          m.burnTimer = 0;
          m.slowTimer = 0;
          events.push({ type: 'respawned', monsterId: m.id, kind: m.kind });
        }
      }
      continue;
    }

    // Boss Phase 2 Transition Check (< 50% HP)
    if (arch.isBoss && m.bossPhase === 1 && m.hp > 0 && m.hp <= m.maxHp * 0.5) {
      m.bossPhase = 2;
      m.state = 'detect';
      m.stateTimer = 0.85;
      m.phaseTransitionTimer = 0.85;
      m.didTriggerWindup = false;
      m.didExecuteAttack = false;
      events.push({ type: 'boss_phase_2', monsterId: m.id, kind: m.kind });
    }

    if (m.phaseTransitionTimer > 0) {
      m.phaseTransitionTimer = Math.max(0, m.phaseTransitionTimer - dt);
      m.yaw = Math.atan2(playerX - m.x, playerZ - m.z);
      if (m.phaseTransitionTimer <= 0) {
        m.state = 'chase';
      }
      continue;
    }

    if (m.state === 'hit') {
      m.hitStunTimer -= dt;
      if (m.hitStunTimer <= 0) {
        m.state = playerAlive ? 'chase' : 'idle';
      }
      continue;
    }

    const distToPlayer = Math.hypot(playerX - m.x, playerZ - m.z);
    const distFromSpawn = Math.hypot(m.x - m.spawnX, m.z - m.spawnZ);
    const speedScale = (m.slowTimer > 0 ? 0.45 : 1.0) * (m.bossPhase === 2 ? 1.32 : 1.0);
    const cdScale = m.bossPhase === 2 ? 0.72 : 1.0;

    // Attack State (Windup telegraph -> Execute -> Recovery)
    if (m.state === 'attack') {
      m.stateTimer -= dt;
      const windup = arch.attackWindup * (m.bossPhase === 2 ? 0.82 : 1.0);
      if (!m.didTriggerWindup) {
        m.didTriggerWindup = true;
        events.push({
          type: 'windup_telegraph',
          monsterId: m.id,
          kind: m.kind,
          attackType: m.pendingAttackType,
          targetX: m.attackTargetX,
          targetZ: m.attackTargetZ,
        });
      }
      if (!m.didExecuteAttack && m.stateTimer <= 0.22) {
        m.didExecuteAttack = true;
        events.push({
          type: 'execute_attack',
          monsterId: m.id,
          kind: m.kind,
          attackType: m.pendingAttackType,
          targetX: m.attackTargetX,
          targetZ: m.attackTargetZ,
        });
      }
      if (m.stateTimer <= 0) {
        m.attackCooldownTimer = arch.attackCooldown * cdScale;
        m.state = playerAlive ? 'chase' : 'idle';
        m.stateTimer = 0.4;
      }
      // Face target during windup
      m.yaw = Math.atan2(m.attackTargetX - m.x, m.attackTargetZ - m.z);
      void windup;
      continue;
    }

    // Stagger AI decision updates (~12Hz) while keeping smooth movement every frame
    m.aiTickAccum += dt;
    if (m.aiTickAccum >= 0.08 + m.aiTickOffset) {
      m.aiTickAccum = 0;

      if (!canTargetPlayer) {
        if (m.state === 'chase' || m.state === 'detect' || m.state === 'retreat') {
          m.state = 'patrol';
          m.patrolTargetX = m.spawnX;
          m.patrolTargetZ = m.spawnZ;
        }
      } else if (arch.canRetreat && m.hp < m.maxHp * 0.28 && distToPlayer < 8.5) {
        m.state = 'retreat';
      } else if (distFromSpawn > arch.leashRange) {
        m.state = 'patrol';
        m.patrolTargetX = m.spawnX;
        m.patrolTargetZ = m.spawnZ;
      } else if (m.state === 'idle' || m.state === 'patrol') {
        if (distToPlayer <= arch.detectRange) {
          m.state = 'detect';
          m.stateTimer = 0.25;
        }
      } else if (m.state === 'detect') {
        m.state = 'chase';
      } else if (m.state === 'chase') {
        const effectiveAttackRange =
          arch.isBoss && m.bossPhase === 2 ? arch.attackRange + 2.2 : arch.attackRange;
        if (distToPlayer <= effectiveAttackRange && m.attackCooldownTimer <= 0) {
          m.state = 'attack';
          m.didTriggerWindup = false;
          m.didExecuteAttack = false;
          m.attackTargetX = playerX;
          m.attackTargetZ = playerZ;

          if (m.kind === 'forest_spirit') {
            m.pendingAttackType = 'spikes';
          } else if (m.kind === 'wild_mushroom') {
            m.pendingAttackType = 'spore';
          } else if (m.kind === 'crystal_golem') {
            m.pendingAttackType = 'shockwave';
          } else if (m.kind === 'crystal_guardian') {
            const roll = Math.abs(Math.sin(m.x * 3.1 + m.hp * 0.7 + m.attackCooldownTimer));
            if (m.bossPhase === 2) {
              if (roll > 0.68) m.pendingAttackType = 'crystal_beam';
              else if (roll > 0.42) m.pendingAttackType = 'nova';
              else if (roll > 0.2) m.pendingAttackType = 'crystal_barrage';
              else m.pendingAttackType = 'shockwave';
            } else {
              m.pendingAttackType = roll > 0.48 ? 'crystal_barrage' : 'shockwave';
            }
          } else {
            m.pendingAttackType = 'melee';
          }

          const totalDur = arch.attackWindup * (m.bossPhase === 2 ? 0.82 : 1.0) + 0.24;
          m.attackDuration = totalDur;
          m.stateTimer = totalDur;
          continue;
        }
      }
    }

    // Continuous Movement & Separation
    let moveDirX = 0;
    let moveDirZ = 0;
    let moveSpeed = 0;

    if (m.state === 'idle') {
      m.stateTimer -= dt;
      if (m.stateTimer <= 0) {
        m.state = 'patrol';
        const ang = (m.x + m.z + i * 2.1) % (Math.PI * 2);
        const rad = 2.5 + (i % 3) * 1.1;
        m.patrolTargetX = m.spawnX + Math.cos(ang) * rad;
        m.patrolTargetZ = m.spawnZ + Math.sin(ang) * rad;
        m.stateTimer = 3.2;
      }
    } else if (m.state === 'patrol') {
      const dx = m.patrolTargetX - m.x;
      const dz = m.patrolTargetZ - m.z;
      const dist = Math.hypot(dx, dz);
      m.stateTimer -= dt;
      if (dist < 0.45 || m.stateTimer <= 0) {
        m.state = 'idle';
        m.stateTimer = 1.8;
      } else {
        moveDirX = dx / dist;
        moveDirZ = dz / dist;
        moveSpeed = arch.moveSpeed * 0.52 * speedScale;
      }
    } else if (m.state === 'chase') {
      const stopDist = Math.max(1.15, arch.attackRange * 0.72);
      if (distToPlayer > stopDist) {
        moveDirX = (playerX - m.x) / Math.max(0.01, distToPlayer);
        moveDirZ = (playerZ - m.z) / Math.max(0.01, distToPlayer);
        moveSpeed = arch.moveSpeed * speedScale;
      } else {
        m.yaw = Math.atan2(playerX - m.x, playerZ - m.z);
      }
    } else if (m.state === 'retreat') {
      const awayX = m.x - playerX;
      const awayZ = m.z - playerZ;
      const dist = Math.hypot(awayX, awayZ);
      if (dist > 10.5 || distFromSpawn > arch.leashRange * 0.85) {
        m.state = 'patrol';
        m.patrolTargetX = m.spawnX;
        m.patrolTargetZ = m.spawnZ;
      } else if (dist > 0.01) {
        moveDirX = awayX / dist;
        moveDirZ = awayZ / dist;
        moveSpeed = arch.moveSpeed * 0.9 * speedScale;
      }
    }

    // Separation force between active monsters so they never stack on top of each other
    let sepX = 0;
    let sepZ = 0;
    for (let j = 0; j < monsters.length; j++) {
      if (i === j) continue;
      const other = monsters[j];
      if (other.state === 'death' || other.state === 'respawn') continue;
      const minSep = arch.bodyRadius + MONSTER_ARCHETYPES[other.kind].bodyRadius + 0.45;
      const dx = m.x - other.x;
      const dz = m.z - other.z;
      const d = Math.hypot(dx, dz);
      if (d > 0.001 && d < minSep) {
        const push = (minSep - d) / minSep;
        sepX += (dx / d) * push * 2.4;
        sepZ += (dz / d) * push * 2.4;
      }
    }

    if (moveSpeed > 0.01 || Math.hypot(sepX, sepZ) > 0.05) {
      const nextX = m.x + (moveDirX * moveSpeed + sepX) * dt;
      const nextZ = m.z + (moveDirZ * moveSpeed + sepZ) * dt;
      const resolved = resolveCircleCollisions(nextX, nextZ, arch.bodyRadius, colliders, zoneRadius);
      m.x = resolved.x;
      m.z = resolved.z;

      // Enforce Haven Safe Zone perimeter across all village buildings, Mira's garden, Ancient Tree & Finn's stall
      if (zoneId === 'haven') {
        for (const safeZone of HAVEN_SAFE_ZONES) {
          const sx = m.x - safeZone.x;
          const sz = m.z - safeZone.z;
          const sDist = Math.hypot(sx, sz);
          const minSafeDist = safeZone.radius + arch.bodyRadius;
          if (sDist < minSafeDist) {
            const nx = sDist > 0.001 ? sx / sDist : m.spawnX - safeZone.x || 1;
            const nz = sDist > 0.001 ? sz / sDist : m.spawnZ - safeZone.z || 1;
            const norm = Math.hypot(nx, nz) || 1;
            m.x = safeZone.x + (nx / norm) * minSafeDist;
            m.z = safeZone.z + (nz / norm) * minSafeDist;
            m.state = 'patrol';
            m.patrolTargetX = m.spawnX;
            m.patrolTargetZ = m.spawnZ;
          }
        }
      }

      if (Math.hypot(moveDirX, moveDirZ) > 0.05) {
        m.yaw = Math.atan2(moveDirX, moveDirZ);
      }
    }
  }

  return events;
}

export function rollMonsterDrops(kind: MonsterKind, rng = Math.random): { itemId: string; quantity: number }[] {
  const arch = MONSTER_ARCHETYPES[kind];
  const results: { itemId: string; quantity: number }[] = [];
  for (const d of arch.drops) {
    if (rng() <= d.chance) {
      const qty =
        d.minQty + Math.floor(rng() * Math.max(1, d.maxQty - d.minQty + 1));
      results.push({ itemId: d.itemId, quantity: qty });
    }
  }
  return results;
}
