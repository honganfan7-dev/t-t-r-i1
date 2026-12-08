import { makeItem } from '../game/items';
import type { NpcDefinition, NpcDialogueLine, SaveProfile, ZoneId, ZoneMeta } from '../types/game';

export const ZONE_METADATA: Record<ZoneId, ZoneMeta> = {
  haven: {
    id: 'haven',
    name: 'Làng Thiên Đường',
    subtitle: 'Trái Tim Đảo Elysia',
    radius: 34,
    accentColor: '#5cb88a',
  },
  forest: {
    id: 'forest',
    name: 'Rừng Thì Thầm',
    subtitle: 'Tán Rừng Cổ Thụ Nắng Ấm',
    radius: 38,
    accentColor: '#3aa68c',
  },
  cave: {
    id: 'cave',
    name: 'Hang Pha Lê',
    subtitle: 'Hang Động Tinh Thể Phát Sáng',
    radius: 30,
    accentColor: '#6bc4e8',
  },
};

export const NPC_DEFINITIONS: Record<string, NpcDefinition> = {
  elder_rowan: {
    id: 'elder_rowan',
    name: 'Trưởng Lão Rowan',
    role: 'Người Giữ Làng',
    zone: 'haven',
    x: -3.2,
    z: -3.8,
    yaw: 0.45,
    lines: [
      {
        speaker: 'Trưởng Lão Rowan',
        role: 'Người Giữ Làng',
        text: 'Chào mừng đến Làng Thiên Đường, người lữ hành trẻ. Con có cảm nhận được làn gió quanh Cây Cổ Thụ dạo này tĩnh lặng lạ thường không?',
      },
      {
        speaker: 'Trưởng Lão Rowan',
        role: 'Người Giữ Làng',
        text: 'Dòng chảy ma lực của Elysia đang suy yếu. Gần đây lũ Slime ở rìa làng cũng trở nên bồn chồn. Hãy chuẩn bị kỹ và thu thập gỗ đá giúp dân làng dựng phòng tuyến nhé.',
      },
      {
        speaker: 'Trưởng Lão Rowan',
        role: 'Người Giữ Làng',
        text: 'Khi sẵn sàng, hãy đánh bại 3 Slime quanh đồng cỏ rồi quay lại báo cho ta, sau đó đi qua cổng đá phía đông vào Rừng Thì Thầm!',
      },
    ],
    firstTalkReward: {
      gold: 30,
      manaShards: 1,
      item: makeItem('rowan_charm', 1),
    },
  },
  mira_gardener: {
    id: 'mira_gardener',
    name: 'Mira',
    role: 'Người Làm Vườn',
    zone: 'haven',
    x: -10.5,
    z: 6.2,
    yaw: 1.15,
    lines: [
      {
        speaker: 'Mira',
        role: 'Người Làm Vườn',
        text: 'Đúng lúc lắm! Sương sớm vừa đọng trên những luống đất trồng dâu nắng ở đây.',
      },
      {
        speaker: 'Mira',
        role: 'Người Làm Vườn',
        text: 'Nếu bị thương khi chiến đấu với quái vật, đừng quên mở Túi Đồ [I] để dùng Thảo Dược Đồng Cỏ hồi phục HP nhé!',
      },
    ],
    firstTalkReward: {
      gold: 20,
      manaShards: 0,
      item: makeItem('sunberry_seed', 4),
    },
  },
  finn_explorer: {
    id: 'finn_explorer',
    name: 'Finn',
    role: 'Nhà Thám Hiểm Đảo',
    zone: 'haven',
    x: 13.8,
    z: 2.8,
    yaw: -1.35,
    lines: [
      {
        speaker: 'Finn',
        role: 'Nhà Thám Hiểm Đảo',
        text: 'Cổng phía đông dẫn thẳng vào Rừng Thì Thầm đấy! Nhớ kết hợp kỹ năng nguyên tố [1] Cầu Lửa, [2] Khiên Nước và [3] Lướt Gió.',
      },
      {
        speaker: 'Finn',
        role: 'Nhà Thám Hiểm Đảo',
        text: 'Mẹo nhỏ này: đánh Lửa + Gió tạo Lốc Xoáy Lửa, Nước + Gió tạo Bão Băng, còn Lửa + Nước tạo Vụ Nổ Hơi Nước cực mạnh!',
      },
    ],
    firstTalkReward: {
      gold: 25,
      manaShards: 1,
    },
  },
  ancient_tree: {
    id: 'ancient_tree',
    name: 'Cây Cổ Thụ Tâm Linh',
    role: 'Thánh Tích Làng',
    zone: 'haven',
    x: 0,
    z: -12.5,
    yaw: 0,
    lines: [
      {
        speaker: 'Cây Cổ Thụ Tâm Linh',
        role: 'Thánh Tích Làng',
        text: 'Nhựa cây hổ phách ấm áp vẫn khẽ nhịp đập dưới lớp vỏ cổ thụ, dù tán lá đang dần phai sắc.',
      },
      {
        speaker: 'Cây Cổ Thụ Tâm Linh',
        role: 'Thánh Tích Làng',
        text: 'Cần có Lõi Cổ Đại từ Hộ Vệ Pha Lê trong Hang Pha Lê mới có thể đánh thức hoàn toàn nguồn sáng của Cây Cổ Thụ.',
      },
    ],
  },
  crystal_shrine: {
    id: 'crystal_shrine',
    name: 'Bàn Thờ Cộng Hưởng Pha Lê',
    role: 'Thánh Điện Hang Động',
    zone: 'cave',
    x: 0,
    z: -8.5,
    yaw: 0,
    lines: [
      {
        speaker: 'Bàn Thờ Cộng Hưởng Pha Lê',
        role: 'Thánh Điện Hang Động',
        text: 'Tiếng ngân trong trẻo vang vọng khắp hang khi những khối tinh thể lam và tím cộng hưởng cùng ánh đèn của bạn.',
      },
      {
        speaker: 'Bàn Thờ Cộng Hưởng Pha Lê',
        role: 'Thánh Điện Hang Động',
        text: 'Hãy cẩn trọng! Hộ Vệ Pha Lê đang canh giữ trái tim hang động ở trung tâm khu vực này.',
      },
    ],
  },
};

export function resolveDynamicNpcLines(
  npcId: string,
  profile: SaveProfile | null
): NpcDialogueLine[] {
  const base = NPC_DEFINITIONS[npcId];
  if (!base) return [];
  if (!profile) return base.lines;

  if (npcId === 'elder_rowan') {
    const slimes = profile.worldProgress.monsterKills.slime ?? 0;
    const hasCore = profile.inventory.some((i) => i.id === 'ancient_core' && i.quantity > 0);
    if (profile.worldProgress.ancientTreeRestored) {
      return [
        {
          speaker: 'Trưởng Lão Rowan',
          role: 'Người Giữ Làng',
          text: 'Thật kỳ diệu! Cây Cổ Thụ đã tỏa sáng trở lại, và cả hòn đảo Elysia đang hân hoan trong hơi thở ấm áp mới.',
        },
        {
          speaker: 'Trưởng Lão Rowan',
          role: 'Người Giữ Làng',
          text: `Hành trình của ${profile.characterName} đã cứu lấy cả thiên đường nhỏ bé này. Hãy tự do khám phá và rèn luyện sức mạnh nguyên tố bất cứ lúc nào!`,
        },
      ];
    }
    if (hasCore) {
      return [
        {
          speaker: 'Trưởng Lão Rowan',
          role: 'Người Giữ Làng',
          text: 'Con đã đánh bại Hộ Vệ Pha Lê và mang được Lõi Cổ Đại trở về sao?! Mau tiến đến Cây Cổ Thụ Tâm Linh ở phía bắc quảng trường để truyền năng lượng khôi phục!',
        },
      ];
    }
    if (slimes >= 3 && !profile.worldProgress.talkedNpcs.includes('elder_rowan_q3')) {
      return [
        {
          speaker: 'Trưởng Lão Rowan',
          role: 'Người Giữ Làng',
          text: 'Làm tốt lắm! Con đã đẩy lùi bầy Slime và bảo vệ bình yên cho Làng Thiên Đường.',
        },
        {
          speaker: 'Trưởng Lão Rowan',
          role: 'Người Giữ Làng',
          text: 'Bây giờ hãy băng qua cổng phía đông để tiến vào Rừng Thì Thầm, tìm hiểu nguồn gốc nhiễu loạn ma lực nhé!',
        },
      ];
    }
    return base.lines.map((line, idx) =>
      idx === 0
        ? {
            ...line,
            text: `Chào mừng đến Elysia, ${profile.characterName}! Ta là Trưởng Lão Rowan. Con có cảm nhận được làn gió quanh Cây Cổ Thụ dạo này tĩnh lặng lạ thường không?`,
          }
        : line
    );
  }

  if (npcId === 'ancient_tree') {
    const hasCore = profile.inventory.some((i) => i.id === 'ancient_core' && i.quantity > 0);
    if (profile.worldProgress.ancientTreeRestored) {
      return [
        {
          speaker: 'Cây Cổ Thụ Tâm Linh',
          role: 'Thánh Tích Làng',
          text: 'Ánh sáng ngọc bích rực rỡ tuôn chảy qua từng nhánh lá. Cây Cổ Thụ Tâm Linh đã hoàn toàn thức tỉnh và che chở cho toàn đảo Elysia!',
        },
      ];
    }
    if (hasCore) {
      return [
        {
          speaker: 'Cây Cổ Thụ Tâm Linh',
          role: 'Thánh Tích Làng',
          text: 'Lõi Cổ Đại đang cộng hưởng mạnh mẽ với thân cây! Nguồn sinh khí tinh khiết đang hòa vào mạch rễ...',
        },
        {
          speaker: 'Cây Cổ Thụ Tâm Linh',
          role: 'Thánh Tích Làng',
          text: 'Chúc mừng chiến binh của Elysia — Cây Cổ Thụ Tâm Linh đã được khôi phục hoàn toàn!',
        },
      ];
    }
  }

  return base.lines;
}
