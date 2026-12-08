import type { SavedResourceNodeState, ZoneId } from '../types/game';

export type ResourceKind = 'wood' | 'stone' | 'magic_herb' | 'crystal' | 'starflower';

export interface ResourceNodeDefinition {
  id: string;
  zone: ZoneId;
  kind: ResourceKind;
  itemId: string;
  label: string;
  actionText: string;
  x: number;
  z: number;
  maxCharges: number;
  amountPerGather: number;
  gatherDuration: number; // seconds
  respawnSeconds: number;
  nightOnly?: boolean;
}

export interface ResourceNodeRuntime extends ResourceNodeDefinition {
  remaining: number;
  respawnAt: number; // epoch ms
}

export const RESOURCE_NODES: ResourceNodeDefinition[] = [
  // Haven Village: Wood & Stone for Quest 02 and cozy gathering
  {
    id: 'haven_wood_1',
    zone: 'haven',
    kind: 'wood',
    itemId: 'wood',
    label: 'Cây Sồi Sáng',
    actionText: 'Chặt Gỗ Sồi',
    x: -16.5,
    z: 1.5,
    maxCharges: 4,
    amountPerGather: 2,
    gatherDuration: 0.65,
    respawnSeconds: 20,
  },
  {
    id: 'haven_wood_2',
    zone: 'haven',
    kind: 'wood',
    itemId: 'wood',
    label: 'Cụm Gỗ Cổ Thụ',
    actionText: 'Chặt Gỗ Sồi',
    x: 15.5,
    z: -5.5,
    maxCharges: 4,
    amountPerGather: 2,
    gatherDuration: 0.65,
    respawnSeconds: 20,
  },
  {
    id: 'haven_wood_3',
    zone: 'haven',
    kind: 'wood',
    itemId: 'wood',
    label: 'Khúc Gỗ Rìa Làng',
    actionText: 'Thu Thập Gỗ',
    x: -4.5,
    z: 16.5,
    maxCharges: 4,
    amountPerGather: 2,
    gatherDuration: 0.65,
    respawnSeconds: 20,
  },
  {
    id: 'haven_stone_1',
    zone: 'haven',
    kind: 'stone',
    itemId: 'stone',
    label: 'Tảng Đá Cuội',
    actionText: 'Khai Thác Đá',
    x: 7.5,
    z: -16.5,
    maxCharges: 3,
    amountPerGather: 2,
    gatherDuration: 0.7,
    respawnSeconds: 22,
  },
  {
    id: 'haven_stone_2',
    zone: 'haven',
    kind: 'stone',
    itemId: 'stone',
    label: 'Mỏ Đá Rìa Suối',
    actionText: 'Khai Thác Đá',
    x: -17.0,
    z: -14.5,
    maxCharges: 3,
    amountPerGather: 2,
    gatherDuration: 0.7,
    respawnSeconds: 22,
  },

  // Whispering Forest: Wood & Magic Herbs
  {
    id: 'forest_wood_1',
    zone: 'forest',
    kind: 'wood',
    itemId: 'wood',
    label: 'Thân Sồi Rừng Sâu',
    actionText: 'Chặt Gỗ Sồi',
    x: -19.5,
    z: 4.5,
    maxCharges: 4,
    amountPerGather: 3,
    gatherDuration: 0.65,
    respawnSeconds: 22,
  },
  {
    id: 'forest_herb_1',
    zone: 'forest',
    kind: 'magic_herb',
    itemId: 'magic_herb',
    label: 'Bụi Thảo Dược Phép',
    actionText: 'Hái Thảo Dược Phép',
    x: -8.5,
    z: -4.5,
    maxCharges: 3,
    amountPerGather: 1,
    gatherDuration: 0.55,
    respawnSeconds: 22,
  },
  {
    id: 'forest_herb_2',
    zone: 'forest',
    kind: 'magic_herb',
    itemId: 'magic_herb',
    label: 'Thảo Dược Bờ Suối',
    actionText: 'Hái Thảo Dược Phép',
    x: 5.5,
    z: 14.5,
    maxCharges: 3,
    amountPerGather: 1,
    gatherDuration: 0.55,
    respawnSeconds: 22,
  },
  {
    id: 'forest_herb_3',
    zone: 'forest',
    kind: 'magic_herb',
    itemId: 'magic_herb',
    label: 'Khóm Thảo Linh Khí',
    actionText: 'Hái Thảo Dược Phép',
    x: 11.5,
    z: -19.5,
    maxCharges: 3,
    amountPerGather: 2,
    gatherDuration: 0.55,
    respawnSeconds: 24,
  },
  {
    id: 'forest_starflower_1',
    zone: 'forest',
    kind: 'starflower',
    itemId: 'starflower_petal',
    label: 'Hoa Tinh Tú Đêm Sao',
    actionText: 'Hái Hoa Tinh Tú',
    x: -11.5,
    z: 8.5,
    maxCharges: 2,
    amountPerGather: 1,
    gatherDuration: 0.6,
    respawnSeconds: 30,
    nightOnly: true,
  },
  {
    id: 'forest_starflower_2',
    zone: 'forest',
    kind: 'starflower',
    itemId: 'starflower_petal',
    label: 'Khóm Hoa Tinh Tú',
    actionText: 'Hái Hoa Tinh Tú',
    x: 16.0,
    z: -5.5,
    maxCharges: 2,
    amountPerGather: 1,
    gatherDuration: 0.6,
    respawnSeconds: 30,
    nightOnly: true,
  },

  // Crystal Cave: Crystal Clusters & Mineral Stones
  {
    id: 'cave_crystal_1',
    zone: 'cave',
    kind: 'crystal',
    itemId: 'crystal',
    label: 'Mạch Pha Lê Xanh',
    actionText: 'Khai Thác Pha Lê',
    x: -9.5,
    z: 16.5,
    maxCharges: 3,
    amountPerGather: 2,
    gatherDuration: 0.72,
    respawnSeconds: 25,
  },
  {
    id: 'cave_crystal_2',
    zone: 'cave',
    kind: 'crystal',
    itemId: 'crystal',
    label: 'Cụm Pha Lê Ánh Sáng',
    actionText: 'Khai Thác Pha Lê',
    x: 10.5,
    z: 14.0,
    maxCharges: 3,
    amountPerGather: 2,
    gatherDuration: 0.72,
    respawnSeconds: 25,
  },
  {
    id: 'cave_crystal_3',
    zone: 'cave',
    kind: 'crystal',
    itemId: 'crystal',
    label: 'Tinh Thể Lam Ngọc',
    actionText: 'Khai Thác Pha Lê',
    x: -14.5,
    z: -10.5,
    maxCharges: 3,
    amountPerGather: 2,
    gatherDuration: 0.72,
    respawnSeconds: 25,
  },
  {
    id: 'cave_stone_1',
    zone: 'cave',
    kind: 'stone',
    itemId: 'stone',
    label: 'Tảng Đá Hang Động',
    actionText: 'Khai Thác Đá',
    x: 13.5,
    z: -9.5,
    maxCharges: 3,
    amountPerGather: 2,
    gatherDuration: 0.7,
    respawnSeconds: 24,
  },
];

export function buildZoneResourceNodes(
  zone: ZoneId,
  savedStates: Readonly<Record<string, SavedResourceNodeState>>,
  now = Date.now()
): ResourceNodeRuntime[] {
  return RESOURCE_NODES.filter((def) => def.zone === zone).map((def) => {
    const saved = savedStates[def.id];
    if (!saved) {
      return { ...def, remaining: def.maxCharges, respawnAt: 0 };
    }
    if (saved.remaining <= 0 && saved.respawnAt > 0 && now >= saved.respawnAt) {
      return { ...def, remaining: def.maxCharges, respawnAt: 0 };
    }
    return {
      ...def,
      remaining: Math.max(0, Math.min(def.maxCharges, saved.remaining)),
      respawnAt: saved.respawnAt,
    };
  });
}

export function harvestResourceNode(
  node: ResourceNodeRuntime,
  now = Date.now()
): { updated: ResourceNodeRuntime; harvestedQty: number; depleted: boolean } {
  if (node.remaining <= 0) {
    return { updated: node, harvestedQty: 0, depleted: true };
  }
  const nextRemaining = node.remaining - 1;
  const depleted = nextRemaining <= 0;
  const updated: ResourceNodeRuntime = {
    ...node,
    remaining: nextRemaining,
    respawnAt: depleted ? now + node.respawnSeconds * 1000 : 0,
  };
  return {
    updated,
    harvestedQty: node.amountPerGather,
    depleted,
  };
}

export function tickResourceNodeRespawns(
  nodes: ResourceNodeRuntime[],
  now = Date.now()
): ResourceNodeRuntime[] {
  const respawned: ResourceNodeRuntime[] = [];
  for (let i = 0; i < nodes.length; i++) {
    const n = nodes[i];
    if (n.remaining <= 0 && n.respawnAt > 0 && now >= n.respawnAt) {
      n.remaining = n.maxCharges;
      n.respawnAt = 0;
      respawned.push(n);
    }
  }
  return respawned;
}
