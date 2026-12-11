import type { ArenaObstacle, StageId, StageSpec } from './types';

// 1. 中央棟・美術室＆中庭 (64m x 48m)
const CHUO_COURTYARD_OBSTACLES: ArenaObstacle[] = [
  // Art Room & Central Building side (West x < 0)
  { id: 'cc-desk-1', kind: 'desk', x: -18, z: -10, width: 3.8, depth: 2.0, height: 1.1, climbable: true, zone: 'artroom' },
  { id: 'cc-desk-2', kind: 'desk', x: -18, z: 10, width: 3.8, depth: 2.0, height: 1.1, climbable: true, zone: 'artroom' },
  { id: 'cc-easel-1', kind: 'easel', x: -12, z: -15, width: 1.6, depth: 1.6, height: 2.0, zone: 'artroom' },
  { id: 'cc-easel-2', kind: 'easel', x: -12, z: 15, width: 1.6, depth: 1.6, height: 2.0, zone: 'artroom' },
  { id: 'cc-wall-1', kind: 'wall', x: -9, z: -5, width: 1.2, depth: 4.5, height: 1.6, zone: 'artroom' },
  { id: 'cc-wall-2', kind: 'wall', x: -9, z: 5, width: 1.2, depth: 4.5, height: 1.6, zone: 'artroom' },
  { id: 'cc-pillar-1', kind: 'pillar', x: -22, z: -14, width: 1.8, depth: 1.8, height: 3.8, zone: 'artroom' },
  { id: 'cc-pillar-2', kind: 'pillar', x: -22, z: 14, width: 1.8, depth: 1.8, height: 3.8, zone: 'artroom' },

  // Central Plaza platforms & cover
  { id: 'cc-plat-c', kind: 'platform', x: 0, z: 0, width: 4.8, depth: 4.8, height: 0.75, climbable: true, zone: 'courtyard' },
  { id: 'cc-wall-n', kind: 'wall', x: 0, z: -12, width: 5.5, depth: 1.2, height: 1.5, zone: 'courtyard' },
  { id: 'cc-wall-s', kind: 'wall', x: 0, z: 12, width: 5.5, depth: 1.2, height: 1.5, zone: 'courtyard' },

  // Courtyard & Cafeteria side (East x > 0)
  { id: 'cc-tobi-1', kind: 'tobibako', x: 18, z: -10, width: 2.8, depth: 2.2, height: 1.35, climbable: true, zone: 'courtyard' },
  { id: 'cc-tobi-2', kind: 'tobibako', x: 18, z: 10, width: 2.8, depth: 2.2, height: 1.35, climbable: true, zone: 'courtyard' },
  { id: 'cc-cafe-1', kind: 'cafetable', x: 12, z: -15, width: 2.4, depth: 2.4, height: 1.1, climbable: true, zone: 'courtyard' },
  { id: 'cc-cafe-2', kind: 'cafetable', x: 12, z: 15, width: 2.4, depth: 2.4, height: 1.1, climbable: true, zone: 'courtyard' },
  { id: 'cc-wall-3', kind: 'wall', x: 9, z: -5, width: 1.2, depth: 4.5, height: 1.6, zone: 'courtyard' },
  { id: 'cc-wall-4', kind: 'wall', x: 9, z: 5, width: 1.2, depth: 4.5, height: 1.6, zone: 'courtyard' },
  { id: 'cc-bench-1', kind: 'bench', x: 22, z: -14, width: 3.2, depth: 1.4, height: 0.9, climbable: true, zone: 'courtyard' },
  { id: 'cc-bench-2', kind: 'bench', x: 22, z: 14, width: 3.2, depth: 1.4, height: 0.9, climbable: true, zone: 'courtyard' },
];

// 2. 高校棟＆中学棟 校舎内 (64m x 48m) - 教室・コモンズ・渡り廊下
const SCHOOL_BUILDINGS_OBSTACLES: ArenaObstacle[] = [
  // Central dividing hallway walls with 3 wide open doorways (North, Center, South)
  { id: 'sb-div-1', kind: 'building_wall', x: -11, z: -15, width: 1.2, depth: 11, height: 3.6, zone: 'indoor' },
  { id: 'sb-div-2', kind: 'building_wall', x: -11, z: 15, width: 1.2, depth: 11, height: 3.6, zone: 'indoor' },
  { id: 'sb-div-3', kind: 'building_wall', x: 11, z: -15, width: 1.2, depth: 11, height: 3.6, zone: 'indoor' },
  { id: 'sb-div-4', kind: 'building_wall', x: 11, z: 15, width: 1.2, depth: 11, height: 3.6, zone: 'indoor' },
  // Cross corridor walls between classrooms (leaving wide 7m central corridor z in [-3.5, 3.5] & outer lanes)
  { id: 'sb-room-nw', kind: 'building_wall', x: -20, z: -7.5, width: 12, depth: 1.0, height: 3.4, zone: 'indoor' },
  { id: 'sb-room-sw', kind: 'building_wall', x: -20, z: 7.5, width: 12, depth: 1.0, height: 3.4, zone: 'indoor' },
  { id: 'sb-room-ne', kind: 'building_wall', x: 20, z: -7.5, width: 12, depth: 1.0, height: 3.4, zone: 'indoor' },
  { id: 'sb-room-se', kind: 'building_wall', x: 20, z: 7.5, width: 12, depth: 1.0, height: 3.4, zone: 'indoor' },

  // Classroom Props (Blackboards, desks, lockers)
  { id: 'sb-bb-w1', kind: 'blackboard', x: -26, z: -15, width: 0.7, depth: 4.5, height: 2.2, zone: 'indoor' },
  { id: 'sb-bb-e1', kind: 'blackboard', x: 26, z: 15, width: 0.7, depth: 4.5, height: 2.2, zone: 'indoor' },
  { id: 'sb-desk-1', kind: 'desk', x: -20, z: -15, width: 3.2, depth: 1.6, height: 1.0, climbable: true, zone: 'indoor' },
  { id: 'sb-desk-2', kind: 'desk', x: -20, z: 15, width: 3.2, depth: 1.6, height: 1.0, climbable: true, zone: 'indoor' },
  { id: 'sb-desk-3', kind: 'desk', x: 20, z: -15, width: 3.2, depth: 1.6, height: 1.0, climbable: true, zone: 'indoor' },
  { id: 'sb-desk-4', kind: 'desk', x: 20, z: 15, width: 3.2, depth: 1.6, height: 1.0, climbable: true, zone: 'indoor' },
  { id: 'sb-lock-n', kind: 'locker', x: 0, z: -18, width: 6.0, depth: 1.2, height: 1.8, zone: 'indoor' },
  { id: 'sb-lock-s', kind: 'locker', x: 0, z: 18, width: 6.0, depth: 1.2, height: 1.8, zone: 'indoor' },
  // Common space tables in center bridge
  { id: 'sb-com-n', kind: 'cafetable', x: -4.5, z: -8, width: 2.4, depth: 2.4, height: 1.0, climbable: true, zone: 'indoor' },
  { id: 'sb-com-s', kind: 'cafetable', x: 4.5, z: 8, width: 2.4, depth: 2.4, height: 1.0, climbable: true, zone: 'indoor' },
  { id: 'sb-plat-c', kind: 'platform', x: 0, z: 0, width: 3.6, depth: 3.6, height: 0.7, climbable: true, zone: 'indoor' },
];

// 3. 大体育館＆グリーンホール (64m x 48m)
const GYM_HALL_OBSTACLES: ArenaObstacle[] = [
  // Stage platform on North side (climbable high ground!)
  { id: 'gym-stage', kind: 'platform', x: 0, z: -19, width: 24, depth: 6.5, height: 1.1, climbable: true, zone: 'gym' },
  // Bleachers on South side
  { id: 'gym-bleach-l', kind: 'bleacher', x: -14, z: 18.5, width: 14, depth: 4.5, height: 1.3, climbable: true, zone: 'gym' },
  { id: 'gym-bleach-r', kind: 'bleacher', x: 14, z: 18.5, width: 14, depth: 4.5, height: 1.3, climbable: true, zone: 'gym' },
  // Basketball Hoops at West and East ends
  { id: 'gym-hoop-w', kind: 'goal', x: -24, z: 0, width: 1.6, depth: 2.6, height: 4.0, zone: 'gym' },
  { id: 'gym-hoop-e', kind: 'goal', x: 24, z: 0, width: 1.6, depth: 2.6, height: 4.0, zone: 'gym' },
  // Vaulting boxes (跳び箱) & gym mats across the court
  { id: 'gym-tobi-1', kind: 'tobibako', x: -12, z: -7, width: 2.8, depth: 2.0, height: 1.35, climbable: true, zone: 'gym' },
  { id: 'gym-tobi-2', kind: 'tobibako', x: -12, z: 7, width: 2.8, depth: 2.0, height: 1.35, climbable: true, zone: 'gym' },
  { id: 'gym-tobi-3', kind: 'tobibako', x: 12, z: -7, width: 2.8, depth: 2.0, height: 1.35, climbable: true, zone: 'gym' },
  { id: 'gym-tobi-4', kind: 'tobibako', x: 12, z: 7, width: 2.8, depth: 2.0, height: 1.35, climbable: true, zone: 'gym' },
  { id: 'gym-wall-1', kind: 'wall', x: -5, z: 0, width: 1.2, depth: 4.8, height: 1.4, zone: 'gym' },
  { id: 'gym-wall-2', kind: 'wall', x: 5, z: 0, width: 1.2, depth: 4.8, height: 1.4, zone: 'gym' },
  { id: 'gym-plat-c', kind: 'platform', x: 0, z: -9.5, width: 4.0, depth: 3.0, height: 0.75, climbable: true, zone: 'gym' },
];

// 4. 第1・第3グラウンド＆テニスコート (68m x 50m)
const CAMPUS_GROUNDS_OBSTACLES: ArenaObstacle[] = [
  // Tennis court low nets (can shoot over or flank around!)
  { id: 'gr-net-n', kind: 'net', x: 0, z: -11, width: 1.0, depth: 11, height: 1.15, zone: 'grounds' },
  { id: 'gr-net-s', kind: 'net', x: 0, z: 11, width: 1.0, depth: 11, height: 1.15, zone: 'grounds' },
  // Dugout benches & team shelters
  { id: 'gr-bench-w1', kind: 'bench', x: -20, z: -13, width: 4.5, depth: 1.5, height: 0.9, climbable: true, zone: 'grounds' },
  { id: 'gr-bench-w2', kind: 'bench', x: -20, z: 13, width: 4.5, depth: 1.5, height: 0.9, climbable: true, zone: 'grounds' },
  { id: 'gr-bench-e1', kind: 'bench', x: 20, z: -13, width: 4.5, depth: 1.5, height: 0.9, climbable: true, zone: 'grounds' },
  { id: 'gr-bench-e2', kind: 'bench', x: 20, z: 13, width: 4.5, depth: 1.5, height: 0.9, climbable: true, zone: 'grounds' },
  // Pitcher's mound / central platform & equipment crates
  { id: 'gr-mound', kind: 'platform', x: 0, z: 0, width: 5.5, depth: 5.5, height: 0.65, climbable: true, zone: 'grounds' },
  { id: 'gr-wall-w', kind: 'wall', x: -11, z: 0, width: 1.3, depth: 5.2, height: 1.45, zone: 'grounds' },
  { id: 'gr-wall-e', kind: 'wall', x: 11, z: 0, width: 1.3, depth: 5.2, height: 1.45, zone: 'grounds' },
  { id: 'gr-tobi-n', kind: 'tobibako', x: -10, z: -14, width: 2.6, depth: 2.0, height: 1.3, climbable: true, zone: 'grounds' },
  { id: 'gr-tobi-s', kind: 'tobibako', x: 10, z: 14, width: 2.6, depth: 2.0, height: 1.3, climbable: true, zone: 'grounds' },
];

// 5. 芝柏オールキャンパス巨大マップ (108m x 80m)
// Unifies 中央棟(West interior) + 中学棟(South-West interior) + 高校棟(East interior) + 中庭(Center) + カフェテリア(North) + 大体育館(North-East) + 第1グラウンド(Far North/East)!
const MEGA_CAMPUS_OBSTACLES: ArenaObstacle[] = [
  // --- 中央棟・美術室エリア (West: x in [-48, -22], z in [-22, 18]) with wide open doorways to Courtyard ---
  { id: 'mc-chuo-e1', kind: 'building_wall', x: -23, z: -15, width: 1.4, depth: 13, height: 4.2, zone: 'chuo' },
  { id: 'mc-chuo-e2', kind: 'building_wall', x: -23, z: 12, width: 1.4, depth: 13, height: 4.2, zone: 'chuo' },
  { id: 'mc-chuo-part', kind: 'building_wall', x: -35, z: -4, width: 14, depth: 1.1, height: 3.6, zone: 'chuo' },
  { id: 'mc-art-desk-1', kind: 'desk', x: -34, z: -14, width: 3.6, depth: 1.8, height: 1.05, climbable: true, zone: 'chuo' },
  { id: 'mc-art-desk-2', kind: 'desk', x: -34, z: 8, width: 3.6, depth: 1.8, height: 1.05, climbable: true, zone: 'chuo' },
  { id: 'mc-easel-1', kind: 'easel', x: -29, z: -17, width: 1.6, depth: 1.6, height: 1.95, zone: 'chuo' },
  { id: 'mc-bb-chuo', kind: 'blackboard', x: -42, z: -14, width: 0.7, depth: 4.6, height: 2.2, zone: 'chuo' },

  // --- 中学棟 1F/コモンズエリア (South: x in [-30, 6], z in [18, 36]) ---
  { id: 'mc-jhs-n1', kind: 'building_wall', x: -20, z: 20, width: 14, depth: 1.3, height: 4.0, zone: 'chugaku' },
  { id: 'mc-jhs-n2', kind: 'building_wall', x: 4, z: 20, width: 12, depth: 1.3, height: 4.0, zone: 'chugaku' },
  { id: 'mc-jhs-desk1', kind: 'desk', x: -16, z: 29, width: 3.4, depth: 1.7, height: 1.05, climbable: true, zone: 'chugaku' },
  { id: 'mc-jhs-desk2', kind: 'desk', x: -2, z: 29, width: 3.4, depth: 1.7, height: 1.05, climbable: true, zone: 'chugaku' },
  { id: 'mc-jhs-lock', kind: 'locker', x: -9, z: 35, width: 7.0, depth: 1.2, height: 1.8, zone: 'chugaku' },

  // --- 高校棟 教室＆廊下エリア (East: x in [22, 48], z in [-6, 32]) ---
  { id: 'mc-hs-w1', kind: 'building_wall', x: 23, z: 2, width: 1.4, depth: 12, height: 4.2, zone: 'koko' },
  { id: 'mc-hs-w2', kind: 'building_wall', x: 23, z: 24, width: 1.4, depth: 12, height: 4.2, zone: 'koko' },
  { id: 'mc-hs-div', kind: 'building_wall', x: 35, z: 12, width: 14, depth: 1.1, height: 3.6, zone: 'koko' },
  { id: 'mc-hs-desk1', kind: 'desk', x: 34, z: 4, width: 3.6, depth: 1.8, height: 1.05, climbable: true, zone: 'koko' },
  { id: 'mc-hs-desk2', kind: 'desk', x: 34, z: 22, width: 3.6, depth: 1.8, height: 1.05, climbable: true, zone: 'koko' },
  { id: 'mc-hs-bb', kind: 'blackboard', x: 43, z: 4, width: 0.7, depth: 4.6, height: 2.2, zone: 'koko' },

  // --- 大体育館エリア (North-East: x in [18, 48], z in [-36, -12]) ---
  { id: 'mc-gym-s', kind: 'building_wall', x: 30, z: -13, width: 16, depth: 1.3, height: 4.0, zone: 'gym' },
  { id: 'mc-gym-hoop', kind: 'goal', x: 45, z: -24, width: 1.6, depth: 2.6, height: 4.0, zone: 'gym' },
  { id: 'mc-gym-tobi', kind: 'tobibako', x: 32, z: -24, width: 2.8, depth: 2.0, height: 1.35, climbable: true, zone: 'gym' },
  { id: 'mc-gym-stage', kind: 'platform', x: 22, z: -32, width: 8, depth: 4.5, height: 1.0, climbable: true, zone: 'gym' },

  // --- カフェテリア＆第1グラウンド (North: x in [-22, 16], z in [-36, -16]) ---
  { id: 'mc-cafe-1', kind: 'cafetable', x: -10, z: -20, width: 2.5, depth: 2.5, height: 1.05, climbable: true, zone: 'cafeteria' },
  { id: 'mc-cafe-2', kind: 'cafetable', x: -2, z: -20, width: 2.5, depth: 2.5, height: 1.05, climbable: true, zone: 'cafeteria' },
  { id: 'mc-net-g1', kind: 'net', x: 4, z: -30, width: 1.0, depth: 9.0, height: 1.15, zone: 'ground1' },
  { id: 'mc-bench-g1', kind: 'bench', x: -14, z: -32, width: 4.2, depth: 1.4, height: 0.9, climbable: true, zone: 'ground1' },

  // --- 中庭＆交流館 (Center Open Courtyard: x in [-20, 20], z in [-14, 16]) ---
  { id: 'mc-center-plat', kind: 'platform', x: 0, z: 0, width: 5.5, depth: 5.5, height: 0.8, climbable: true, zone: 'courtyard' },
  { id: 'mc-wall-n', kind: 'wall', x: 0, z: -10, width: 5.0, depth: 1.2, height: 1.45, zone: 'courtyard' },
  { id: 'mc-wall-s', kind: 'wall', x: 0, z: 10, width: 5.0, depth: 1.2, height: 1.45, zone: 'courtyard' },
  { id: 'mc-wall-w', kind: 'wall', x: -11, z: 0, width: 1.2, depth: 5.0, height: 1.45, zone: 'courtyard' },
  { id: 'mc-wall-e', kind: 'wall', x: 11, z: 0, width: 1.2, depth: 5.0, height: 1.45, zone: 'courtyard' },
  { id: 'mc-koryu-plat', kind: 'platform', x: 14, z: -10, width: 4.2, depth: 4.2, height: 0.9, climbable: true, zone: 'courtyard' },
];

export const STAGES: Record<StageId, StageSpec> = {
  chuo_courtyard: {
    id: 'chuo_courtyard',
    name: '中央棟・美術室＆中庭',
    subtitle: '定番キャンパスバトル',
    description: '木床の美術室・イーゼルと中庭・カフェテリアが繋がる立体バトルフィールド',
    width: 64,
    depth: 48,
    gridCols: 128,
    gridRows: 96,
    theme: 'courtyard',
    orangeSpawns: [
      { x: -27, z: -3.5, yaw: -Math.PI / 2 },
      { x: -27, z: 3.5, yaw: -Math.PI / 2 },
    ],
    cyanSpawns: [
      { x: 27, z: -3.5, yaw: Math.PI / 2 },
      { x: 27, z: 3.5, yaw: Math.PI / 2 },
    ],
    obstacles: CHUO_COURTYARD_OBSTACLES,
  },
  school_buildings: {
    id: 'school_buildings',
    name: '高校棟＆中学棟 校舎内',
    subtitle: '屋内教室＆コモンズ戦',
    description: '黒板・机・ロッカーが並ぶ教室と長い廊下・渡り廊下を駆け抜ける屋内戦！',
    width: 64,
    depth: 48,
    gridCols: 128,
    gridRows: 96,
    theme: 'indoor',
    orangeSpawns: [
      { x: -27.5, z: -2.2, yaw: -Math.PI / 2 },
      { x: -27.5, z: 2.2, yaw: -Math.PI / 2 },
    ],
    cyanSpawns: [
      { x: 27.5, z: -2.2, yaw: Math.PI / 2 },
      { x: 27.5, z: 2.2, yaw: Math.PI / 2 },
    ],
    obstacles: SCHOOL_BUILDINGS_OBSTACLES,
  },
  gym_hall: {
    id: 'gym_hall',
    name: '大体育館＆グリーンホール',
    subtitle: '高台ステージ＆跳び箱アリーナ',
    description: '高台ステージと観客席、跳び箱・バスケゴールが配置された爽快アリーナ',
    width: 64,
    depth: 48,
    gridCols: 128,
    gridRows: 96,
    theme: 'gym',
    orangeSpawns: [
      { x: -27, z: -5, yaw: -Math.PI / 2 },
      { x: -27, z: 5, yaw: -Math.PI / 2 },
    ],
    cyanSpawns: [
      { x: 27, z: -5, yaw: Math.PI / 2 },
      { x: 27, z: 5, yaw: Math.PI / 2 },
    ],
    obstacles: GYM_HALL_OBSTACLES,
  },
  campus_grounds: {
    id: 'campus_grounds',
    name: '第1・第3グラウンド＆コート',
    subtitle: '開放的ロングレンジ戦',
    description: 'テニスコートのネットと野球マウンドを中心に遠距離からも狙い撃てる広大ステージ',
    width: 68,
    depth: 50,
    gridCols: 136,
    gridRows: 100,
    theme: 'grounds',
    orangeSpawns: [
      { x: -29, z: -4, yaw: -Math.PI / 2 },
      { x: -29, z: 4, yaw: -Math.PI / 2 },
    ],
    cyanSpawns: [
      { x: 29, z: -4, yaw: Math.PI / 2 },
      { x: 29, z: 4, yaw: Math.PI / 2 },
    ],
    obstacles: CAMPUS_GROUNDS_OBSTACLES,
  },
  mega_campus: {
    id: 'mega_campus',
    name: '芝柏オールキャンパス巨大マップ',
    subtitle: '全校舎＋中庭＋体育館＋グラウンド統合',
    description: '中央棟・中学棟・高校棟の建物内から中庭・カフェテリア・体育館・第1グラウンドまで完全一体化！',
    width: 108,
    depth: 80,
    gridCols: 162,
    gridRows: 120,
    theme: 'mega',
    orangeSpawns: [
      { x: -46, z: -10, yaw: -Math.PI / 2 },
      { x: -46, z: 4, yaw: -Math.PI / 2 },
    ],
    cyanSpawns: [
      { x: 46, z: 10, yaw: Math.PI / 2 },
      { x: 46, z: -4, yaw: Math.PI / 2 },
    ],
    obstacles: MEGA_CAMPUS_OBSTACLES,
  },
};

export const STAGE_LIST: StageSpec[] = [
  STAGES.chuo_courtyard,
  STAGES.school_buildings,
  STAGES.gym_hall,
  STAGES.campus_grounds,
  STAGES.mega_campus,
];

export function getStageSpec(id: StageId): StageSpec {
  return STAGES[id] ?? STAGES.chuo_courtyard;
}

export const WAITING_CLASSROOM_PRACTICE_X = 2.0;

export const WAITING_CLASSROOM_STAGE: StageSpec = {
  id: 'chuo_courtyard',
  name: '待機教室＆試し撃ちスペース',
  subtitle: 'チャット交流＆武器練習ルーム',
  description: '左側はチャット専用教室（武器禁止）、右側は試し撃ち練習スペース（撃破なし）',
  width: 36,
  depth: 22,
  gridCols: 72,
  gridRows: 44,
  theme: 'indoor',
  orangeSpawns: [
    { x: -11, z: -2.5, yaw: -Math.PI / 2 },
    { x: -11, z: 2.5, yaw: -Math.PI / 2 },
  ],
  cyanSpawns: [
    { x: -6, z: -2.5, yaw: -Math.PI / 2 },
    { x: -6, z: 2.5, yaw: -Math.PI / 2 },
  ],
  obstacles: [
    // West Classroom zone (x < 2.0): Blackboard, Teacher & Student Desks, Lockers
    { id: 'wr-bb', kind: 'blackboard', x: -16.2, z: 0, width: 0.7, depth: 5.5, height: 2.3, zone: 'classroom' },
    { id: 'wr-teacher', kind: 'desk', x: -13.2, z: 0, width: 1.8, depth: 3.4, height: 1.0, climbable: true, zone: 'classroom' },
    { id: 'wr-desk-nw', kind: 'desk', x: -8.5, z: -5.2, width: 2.6, depth: 1.6, height: 0.95, climbable: true, zone: 'classroom' },
    { id: 'wr-desk-sw', kind: 'desk', x: -8.5, z: 5.2, width: 2.6, depth: 1.6, height: 0.95, climbable: true, zone: 'classroom' },
    { id: 'wr-desk-ne', kind: 'desk', x: -3.2, z: -5.2, width: 2.6, depth: 1.6, height: 0.95, climbable: true, zone: 'classroom' },
    { id: 'wr-desk-se', kind: 'desk', x: -3.2, z: 5.2, width: 2.6, depth: 1.6, height: 0.95, climbable: true, zone: 'classroom' },
    { id: 'wr-lock-n', kind: 'locker', x: -9.0, z: -9.8, width: 6.5, depth: 1.1, height: 1.8, zone: 'classroom' },
    { id: 'wr-lock-s', kind: 'locker', x: -9.0, z: 9.8, width: 6.5, depth: 1.1, height: 1.8, zone: 'classroom' },

    // Dividing doorway wall between Classroom (West) and Practice Zone (East), open center z in [-3.8, 3.8]
    { id: 'wr-div-n', kind: 'building_wall', x: 2.0, z: -7.4, width: 1.0, depth: 7.2, height: 3.5, zone: 'divider' },
    { id: 'wr-div-s', kind: 'building_wall', x: 2.0, z: 7.4, width: 1.0, depth: 7.2, height: 3.5, zone: 'divider' },

    // East Adjacent Weapon Practice Zone (x >= 2.0)
    { id: 'wr-prac-plat', kind: 'platform', x: 9.5, z: 0, width: 3.8, depth: 3.8, height: 0.75, climbable: true, zone: 'practice' },
    { id: 'wr-prac-tobi', kind: 'tobibako', x: 13.8, z: -5.2, width: 2.4, depth: 1.8, height: 1.3, climbable: true, zone: 'practice' },
    { id: 'wr-prac-easel', kind: 'easel', x: 14.5, z: 5.2, width: 1.6, depth: 1.6, height: 1.95, zone: 'practice' },
    { id: 'wr-prac-wall', kind: 'wall', x: 6.2, z: -4.8, width: 1.1, depth: 3.4, height: 1.35, zone: 'practice' },
  ],
};
