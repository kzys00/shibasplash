import type { ArenaObstacle, StageId, StageSpec } from './types';

// 1. 中央棟・美術室＆中庭（立体2階層） (64m x 48m, upperFloorY: 3.2)
// PDF Page 2, 6, 7, 8: 中央棟(West: 図書室/ピロティー/2F美術室バルコニー) ↔ 中庭 ↔ カフェテリア・交流館(East)
const CHUO_COURTYARD_OBSTACLES: ArenaObstacle[] = [
  // West Wing: 中央棟 (x in [-32, -10]) with 1F ピロティー + 2F バルコニー
  { id: 'cc-chuo-wall-nw', kind: 'building_wall', x: -31.4, z: -14, width: 1.2, depth: 20, height: 5.4, zone: 'artroom' },
  { id: 'cc-chuo-wall-sw', kind: 'building_wall', x: -31.4, z: 14, width: 1.2, depth: 20, height: 5.4, zone: 'artroom' },
  { id: 'cc-chuo-wall-ne', kind: 'building_wall', x: -11, z: -15.5, width: 1.2, depth: 15, height: 5.0, zone: 'artroom' },
  { id: 'cc-chuo-wall-se', kind: 'building_wall', x: -11, z: 15.5, width: 1.2, depth: 15, height: 5.0, zone: 'artroom' },
  { id: 'cc-chuo-div-s', kind: 'building_wall', x: -26.5, z: 14, width: 7.0, depth: 1.0, height: 3.0, zone: 'artroom' },

  // West 2F Balcony / 美術室ロフト (y = 3.2, open underneath at y = 0!)
  { id: 'cc-2f-west', kind: 'upper_floor', x: -18, z: 0, width: 11, depth: 24, height: 3.2, baseY: 2.9, climbable: true, zone: 'artroom_2f' },
  { id: 'cc-stairs-wn', kind: 'stairs', x: -18, z: -15.5, width: 4.4, depth: 7.0, height: 3.2, baseY: 0, slopeDir: 'pz', climbable: true, zone: 'artroom_2f' },
  { id: 'cc-stairs-ws', kind: 'stairs', x: -18, z: 15.5, width: 4.4, depth: 7.0, height: 3.2, baseY: 0, slopeDir: 'nz', climbable: true, zone: 'artroom_2f' },
  { id: 'cc-2f-rail-w', kind: 'wall', x: -12.8, z: 0, width: 0.6, depth: 12, height: 4.1, baseY: 3.2, zone: 'artroom_2f' },
  { id: 'cc-2f-easel', kind: 'easel', x: -20.5, z: -4, width: 1.5, depth: 1.5, height: 5.0, baseY: 3.2, zone: 'artroom_2f' },

  // 1F Art Room & Library Props
  { id: 'cc-desk-1', kind: 'desk', x: -24.5, z: -9.5, width: 3.4, depth: 1.8, height: 1.05, climbable: true, zone: 'artroom' },
  { id: 'cc-desk-2', kind: 'desk', x: -24.5, z: 9.5, width: 3.4, depth: 1.8, height: 1.05, climbable: true, zone: 'artroom' },
  { id: 'cc-easel-1', kind: 'easel', x: -15, z: -8, width: 1.6, depth: 1.6, height: 2.0, zone: 'artroom' },
  { id: 'cc-easel-2', kind: 'easel', x: -15, z: 8, width: 1.6, depth: 1.6, height: 2.0, zone: 'artroom' },

  // Central Plaza (中庭)
  { id: 'cc-plat-c', kind: 'platform', x: 0, z: 0, width: 4.8, depth: 4.8, height: 0.8, climbable: true, zone: 'courtyard' },
  { id: 'cc-wall-n', kind: 'wall', x: 0, z: -12, width: 5.5, depth: 1.2, height: 1.5, zone: 'courtyard' },
  { id: 'cc-wall-s', kind: 'wall', x: 0, z: 12, width: 5.5, depth: 1.2, height: 1.5, zone: 'courtyard' },
  { id: 'cc-baiten', kind: 'wall', x: -4.5, z: -19, width: 6.5, depth: 2.4, height: 2.6, zone: 'courtyard' },

  // East Wing: 交流館テラス (2F deck y = 3.2) & カフェテリア中庭
  { id: 'cc-2f-east', kind: 'upper_floor', x: 18, z: 0, width: 10, depth: 20, height: 3.2, baseY: 2.9, climbable: true, zone: 'koryu_2f' },
  { id: 'cc-stairs-en', kind: 'stairs', x: 18, z: -13.5, width: 4.4, depth: 7.0, height: 3.2, baseY: 0, slopeDir: 'pz', climbable: true, zone: 'koryu_2f' },
  { id: 'cc-stairs-es', kind: 'stairs', x: 18, z: 13.5, width: 4.4, depth: 7.0, height: 3.2, baseY: 0, slopeDir: 'nz', climbable: true, zone: 'koryu_2f' },
  { id: 'cc-2f-rail-e', kind: 'wall', x: 13.3, z: 0, width: 0.6, depth: 10, height: 4.1, baseY: 3.2, zone: 'koryu_2f' },

  { id: 'cc-tobi-1', kind: 'tobibako', x: 10.5, z: -7.5, width: 2.6, depth: 2.0, height: 1.35, climbable: true, zone: 'courtyard' },
  { id: 'cc-tobi-2', kind: 'tobibako', x: 10.5, z: 7.5, width: 2.6, depth: 2.0, height: 1.35, climbable: true, zone: 'courtyard' },
  { id: 'cc-cafe-1', kind: 'cafetable', x: 8.5, z: -16.5, width: 2.4, depth: 2.4, height: 1.1, climbable: true, zone: 'courtyard' },
  { id: 'cc-cafe-2', kind: 'cafetable', x: 8.5, z: 16.5, width: 2.4, depth: 2.4, height: 1.1, climbable: true, zone: 'courtyard' },
  { id: 'cc-bench-1', kind: 'bench', x: 26, z: -14, width: 3.2, depth: 1.4, height: 0.9, climbable: true, zone: 'courtyard' },
  { id: 'cc-bench-2', kind: 'bench', x: 26, z: 14, width: 3.2, depth: 1.4, height: 0.9, climbable: true, zone: 'courtyard' },
];

// 2. 中央棟・高校棟・中学棟 校舎内（2階層立体マップ） (68m x 52m, upperFloorY: 3.2)
// PDF Pages 6-17: 周囲壁・教室仕切り壁・渡り廊下・2Fフロア＆階段を忠実に再現
const SCHOOL_BUILDINGS_OBSTACLES: ArenaObstacle[] = [
  // Enclosed Outer Perimeter Walls (Indoor Shell)
  { id: 'sb-outer-n', kind: 'building_wall', x: 0, z: -25.4, width: 68, depth: 1.2, height: 5.8, zone: 'perimeter' },
  { id: 'sb-outer-s', kind: 'building_wall', x: 0, z: 25.4, width: 68, depth: 1.2, height: 5.8, zone: 'perimeter' },
  { id: 'sb-outer-w', kind: 'building_wall', x: -33.4, z: 0, width: 1.2, depth: 49.6, height: 5.8, zone: 'perimeter' },
  { id: 'sb-outer-e', kind: 'building_wall', x: 33.4, z: 0, width: 1.2, depth: 49.6, height: 5.8, zone: 'perimeter' },

  // Wing Dividing Corridor Walls (West 中央棟 / Center コモンズ / East 高校棟) with 3 wide doorways
  { id: 'sb-div-w1', kind: 'building_wall', x: -11.5, z: -17.3, width: 1.1, depth: 15, height: 5.2, zone: 'indoor' },
  { id: 'sb-div-w2', kind: 'building_wall', x: -11.5, z: 17.3, width: 1.1, depth: 15, height: 5.2, zone: 'indoor' },
  { id: 'sb-div-e1', kind: 'building_wall', x: 11.5, z: -17.3, width: 1.1, depth: 15, height: 5.2, zone: 'indoor' },
  { id: 'sb-div-e2', kind: 'building_wall', x: 11.5, z: 17.3, width: 1.1, depth: 15, height: 5.2, zone: 'indoor' },

  // Classroom Partition Walls (leaving staircases and central corridor wide open)
  { id: 'sb-room-nw', kind: 'building_wall', x: -16.5, z: -7.5, width: 7.0, depth: 1.0, height: 3.1, zone: 'indoor' },
  { id: 'sb-room-sw', kind: 'building_wall', x: -16.5, z: 7.5, width: 7.0, depth: 1.0, height: 3.1, zone: 'indoor' },
  { id: 'sb-room-ne', kind: 'building_wall', x: 16.5, z: -7.5, width: 7.0, depth: 1.0, height: 3.1, zone: 'indoor' },
  { id: 'sb-room-se', kind: 'building_wall', x: 16.5, z: 7.5, width: 7.0, depth: 1.0, height: 3.1, zone: 'indoor' },

  // --- 2F Upper Floors & Bridges (y = 3.2, walk freely underneath at y = 0!) ---
  // 中央棟 2F (美術室・理科室側)
  { id: 'sb-2f-west-n', kind: 'upper_floor', x: -21, z: -15.5, width: 18, depth: 11, height: 3.2, baseY: 2.9, climbable: true, zone: '2f' },
  { id: 'sb-2f-west-s', kind: 'upper_floor', x: -21, z: 15.5, width: 18, depth: 11, height: 3.2, baseY: 2.9, climbable: true, zone: '2f' },
  // 高校棟 2F (2-1..2-4教室側)
  { id: 'sb-2f-east-n', kind: 'upper_floor', x: 21, z: -15.5, width: 18, depth: 11, height: 3.2, baseY: 2.9, climbable: true, zone: '2f' },
  { id: 'sb-2f-east-s', kind: 'upper_floor', x: 21, z: 15.5, width: 18, depth: 11, height: 3.2, baseY: 2.9, climbable: true, zone: '2f' },
  // 中学棟コモンズ 2F 中央ブリッジ (connects West 2F ↔ East 2F across North & South & Center!)
  { id: 'sb-2f-bridge-n', kind: 'upper_floor', x: 0, z: -15.5, width: 24, depth: 6.5, height: 3.2, baseY: 2.9, climbable: true, zone: '2f' },
  { id: 'sb-2f-bridge-s', kind: 'upper_floor', x: 0, z: 15.5, width: 24, depth: 6.5, height: 3.2, baseY: 2.9, climbable: true, zone: '2f' },
  { id: 'sb-2f-commons', kind: 'upper_floor', x: 0, z: 0, width: 11, depth: 24.5, height: 3.2, baseY: 2.9, climbable: true, zone: '2f' },

  // 4 Wide Staircases connecting 1F <-> 2F (Center North/South, West, East)
  { id: 'sb-stairs-cn', kind: 'stairs', x: 0, z: -19.5, width: 4.5, depth: 7.5, height: 3.2, baseY: 0, slopeDir: 'pz', climbable: true, zone: 'stairs' },
  { id: 'sb-stairs-cs', kind: 'stairs', x: 0, z: 19.5, width: 4.5, depth: 7.5, height: 3.2, baseY: 0, slopeDir: 'nz', climbable: true, zone: 'stairs' },
  { id: 'sb-stairs-w', kind: 'stairs', x: -24, z: -6.5, width: 4.2, depth: 7.0, height: 3.2, baseY: 0, slopeDir: 'nz', climbable: true, zone: 'stairs' },
  { id: 'sb-stairs-e', kind: 'stairs', x: 24, z: 6.5, width: 4.2, depth: 7.0, height: 3.2, baseY: 0, slopeDir: 'pz', climbable: true, zone: 'stairs' },

  // 2F Classroom Desks & Balcony Railings
  { id: 'sb-2f-rail-n', kind: 'wall', x: 0, z: -12.5, width: 12, depth: 0.6, height: 4.1, baseY: 3.2, zone: '2f' },
  { id: 'sb-2f-rail-s', kind: 'wall', x: 0, z: 12.5, width: 12, depth: 0.6, height: 4.1, baseY: 3.2, zone: '2f' },
  { id: 'sb-2f-desk-w', kind: 'desk', x: -20, z: -16, width: 3.0, depth: 1.5, height: 4.15, baseY: 3.2, climbable: true, zone: '2f' },
  { id: 'sb-2f-desk-e', kind: 'desk', x: 20, z: 16, width: 3.0, depth: 1.5, height: 4.15, baseY: 3.2, climbable: true, zone: '2f' },

  // 1F Classroom Props (Blackboards, desks, lockers, common tables)
  { id: 'sb-bb-w1', kind: 'blackboard', x: -31.8, z: -15, width: 0.7, depth: 4.5, height: 2.2, zone: 'indoor' },
  { id: 'sb-bb-e1', kind: 'blackboard', x: 31.8, z: 15, width: 0.7, depth: 4.5, height: 2.2, zone: 'indoor' },
  { id: 'sb-desk-1', kind: 'desk', x: -16.5, z: -15.5, width: 3.2, depth: 1.6, height: 1.0, climbable: true, zone: 'indoor' },
  { id: 'sb-desk-2', kind: 'desk', x: -16.5, z: 15.5, width: 3.2, depth: 1.6, height: 1.0, climbable: true, zone: 'indoor' },
  { id: 'sb-desk-3', kind: 'desk', x: 16.5, z: -15.5, width: 3.2, depth: 1.6, height: 1.0, climbable: true, zone: 'indoor' },
  { id: 'sb-desk-4', kind: 'desk', x: 16.5, z: 15.5, width: 3.2, depth: 1.6, height: 1.0, climbable: true, zone: 'indoor' },
  { id: 'sb-lock-n', kind: 'locker', x: -6.5, z: -23.6, width: 5.5, depth: 1.1, height: 1.8, zone: 'indoor' },
  { id: 'sb-lock-s', kind: 'locker', x: 6.5, z: 23.6, width: 5.5, depth: 1.1, height: 1.8, zone: 'indoor' },
  { id: 'sb-plat-c', kind: 'platform', x: 0, z: 0, width: 3.8, depth: 3.8, height: 0.7, climbable: true, zone: 'indoor' },
];

// 3. 大体育館＆グリーンホール（観客席・2F通路） (64m x 48m, upperFloorY: 3.0)
// PDF Page 3, 4, 5: 観客席(North 2Fデッキ) + ステージ(East高台) + 南側ロビー・高校棟/カフェ連絡通路 + 外周室内壁
const GYM_HALL_OBSTACLES: ArenaObstacle[] = [
  // Enclosed Gym Walls (with wide South corridor openings)
  { id: 'gym-wall-n', kind: 'building_wall', x: 0, z: -23.4, width: 64, depth: 1.2, height: 6.2, zone: 'gym' },
  { id: 'gym-wall-w', kind: 'building_wall', x: -31.4, z: 0, width: 1.2, depth: 45.6, height: 6.2, zone: 'gym' },
  { id: 'gym-wall-e', kind: 'building_wall', x: 31.4, z: 0, width: 1.2, depth: 45.6, height: 6.2, zone: 'gym' },
  { id: 'gym-wall-sw', kind: 'building_wall', x: -17, z: 23.4, width: 28, depth: 1.2, height: 5.6, zone: 'gym' },
  { id: 'gym-wall-se', kind: 'building_wall', x: 17, z: 23.4, width: 28, depth: 1.2, height: 5.6, zone: 'gym' },
  // South Hallway Partition (Toilets & Cafe/High School entrance hall, Page 3)
  { id: 'gym-lobby-w', kind: 'building_wall', x: -16, z: 16.5, width: 12, depth: 1.1, height: 3.4, zone: 'gym' },
  { id: 'gym-lobby-e', kind: 'building_wall', x: 14, z: 16.5, width: 16, depth: 1.1, height: 3.4, zone: 'gym' },

  // North 2F 観客席デッキ (Upper Floor y = 3.0!)
  { id: 'gym-2f-stands', kind: 'upper_floor', x: 0, z: -18.5, width: 42, depth: 8.5, height: 3.0, baseY: 2.7, climbable: true, zone: 'gym_2f' },
  { id: 'gym-stairs-w', kind: 'stairs', x: -24.5, z: -18.5, width: 7.0, depth: 5.5, height: 3.0, baseY: 0, slopeDir: 'px', climbable: true, zone: 'gym_2f' },
  { id: 'gym-stairs-e', kind: 'stairs', x: 24.5, z: -18.5, width: 7.0, depth: 5.5, height: 3.0, baseY: 0, slopeDir: 'nx', climbable: true, zone: 'gym_2f' },
  { id: 'gym-2f-rail', kind: 'wall', x: 0, z: -14.5, width: 32, depth: 0.6, height: 3.9, baseY: 3.0, zone: 'gym_2f' },

  // East Raised ステージ (Page 3: ステージ at East end)
  { id: 'gym-stage', kind: 'platform', x: 25.5, z: 0, width: 9.5, depth: 20, height: 1.35, climbable: true, zone: 'gym' },
  { id: 'gym-stage-stairs', kind: 'stairs', x: 18.8, z: 0, width: 4.0, depth: 7.0, height: 1.35, baseY: 0, slopeDir: 'px', climbable: true, zone: 'gym' },

  // Basketball Hoops & Floor Bleachers / Vaulting Boxes
  { id: 'gym-hoop-w', kind: 'goal', x: -24, z: 0, width: 1.6, depth: 2.6, height: 4.0, zone: 'gym' },
  { id: 'gym-hoop-e', kind: 'goal', x: 18, z: -6.5, width: 1.6, depth: 2.6, height: 4.0, zone: 'gym' },
  { id: 'gym-bleach-l', kind: 'bleacher', x: -11, z: -11, width: 10, depth: 3.8, height: 1.3, climbable: true, zone: 'gym' },
  { id: 'gym-bleach-r', kind: 'bleacher', x: 11, z: -11, width: 10, depth: 3.8, height: 1.3, climbable: true, zone: 'gym' },
  { id: 'gym-tobi-1', kind: 'tobibako', x: -11, z: -2, width: 2.8, depth: 2.0, height: 1.35, climbable: true, zone: 'gym' },
  { id: 'gym-tobi-2', kind: 'tobibako', x: -11, z: 7, width: 2.8, depth: 2.0, height: 1.35, climbable: true, zone: 'gym' },
  { id: 'gym-tobi-3', kind: 'tobibako', x: 8, z: 7, width: 2.8, depth: 2.0, height: 1.35, climbable: true, zone: 'gym' },
  { id: 'gym-wall-1', kind: 'wall', x: -2, z: 1.5, width: 1.2, depth: 4.8, height: 1.45, zone: 'gym' },
  { id: 'gym-wall-2', kind: 'wall', x: 7, z: -2.5, width: 1.2, depth: 4.8, height: 1.45, zone: 'gym' },
];

// 4. 第1・第3グラウンド＆テニスコート (68m x 50m, upperFloorY: 2.8)
// PDF Page 1, 2: 第1グラウンド + テニスコート + クラブ棟展望テラス
const CAMPUS_GROUNDS_OBSTACLES: ArenaObstacle[] = [
  // Club House 2F Viewing Deck (North-West corner from PDF Page 1)
  { id: 'gr-club-deck', kind: 'upper_floor', x: -24, z: -19, width: 14, depth: 8, height: 2.8, baseY: 2.5, climbable: true, zone: 'club_2f' },
  { id: 'gr-club-stairs', kind: 'stairs', x: -14, z: -19, width: 6.0, depth: 4.4, height: 2.8, baseY: 0, slopeDir: 'nx', climbable: true, zone: 'club_2f' },
  { id: 'gr-club-rail', kind: 'wall', x: -24, z: -15.3, width: 12, depth: 0.6, height: 3.7, baseY: 2.8, zone: 'club_2f' },

  // Tennis court nets
  { id: 'gr-net-n', kind: 'net', x: 0, z: -11, width: 1.0, depth: 11, height: 1.15, zone: 'grounds' },
  { id: 'gr-net-s', kind: 'net', x: 0, z: 11, width: 1.0, depth: 11, height: 1.15, zone: 'grounds' },

  // Dugout benches & spectator stands
  { id: 'gr-bench-w1', kind: 'bench', x: -20, z: 14, width: 4.5, depth: 1.5, height: 0.9, climbable: true, zone: 'grounds' },
  { id: 'gr-bench-e1', kind: 'bench', x: 20, z: -14, width: 4.5, depth: 1.5, height: 0.9, climbable: true, zone: 'grounds' },
  { id: 'gr-bench-e2', kind: 'bench', x: 20, z: 14, width: 4.5, depth: 1.5, height: 0.9, climbable: true, zone: 'grounds' },
  { id: 'gr-bleach-se', kind: 'bleacher', x: 18, z: 20.5, width: 14, depth: 4.2, height: 1.4, climbable: true, zone: 'grounds' },

  // Pitcher's mound & covers
  { id: 'gr-mound', kind: 'platform', x: 0, z: 0, width: 5.5, depth: 5.5, height: 0.7, climbable: true, zone: 'grounds' },
  { id: 'gr-wall-w', kind: 'wall', x: -11, z: 0, width: 1.3, depth: 5.2, height: 1.45, zone: 'grounds' },
  { id: 'gr-wall-e', kind: 'wall', x: 11, z: 0, width: 1.3, depth: 5.2, height: 1.45, zone: 'grounds' },
  { id: 'gr-tobi-n', kind: 'tobibako', x: -10, z: -10, width: 2.6, depth: 2.0, height: 1.3, climbable: true, zone: 'grounds' },
  { id: 'gr-tobi-s', kind: 'tobibako', x: 10, z: 10, width: 2.6, depth: 2.0, height: 1.3, climbable: true, zone: 'grounds' },
];

// 5. 芝柏オールキャンパス巨大立体マップ (108m x 80m, upperFloorY: 3.4)
// PDF Pages 1-17 完全準拠:
// - NW: 第1グラウンド + カフェテリア + テニスコート
// - NE: 大体育館 (室内壁 + 2F観客席 + ステージ)
// - Center: 中庭 + 交流館 (2Fテラス + 渡り廊下)
// - SW/W: 中央棟 (図書館/ピロティー/売店/2F美術室・バルコニー + 外周・部屋壁 + 階段)
// - South: 中学棟 (1F教員ロビー/昇降口 + 2Fコモンズデッキ + 階段)
// - East: 高校棟 (1F・2F教室群 + 2F連絡スカイブリッジ ↔ 大体育館/中央棟)
const MEGA_CAMPUS_OBSTACLES: ArenaObstacle[] = [
  // --- 1. 中央棟 (West-South: x in [-50, -14], z in [-6, 20]) ---
  { id: 'mc-chuo-w', kind: 'building_wall', x: -50.4, z: 6.5, width: 1.2, depth: 24.8, height: 5.8, zone: 'chuo' },
  { id: 'mc-chuo-n1', kind: 'building_wall', x: -41, z: -6.5, width: 20, depth: 1.2, height: 5.4, zone: 'chuo' },
  { id: 'mc-chuo-n2', kind: 'building_wall', x: -20, z: -6.5, width: 12, depth: 1.2, height: 5.4, zone: 'chuo' },
  { id: 'mc-chuo-s1', kind: 'building_wall', x: -43, z: 19.5, width: 16, depth: 1.2, height: 5.4, zone: 'chuo' },
  { id: 'mc-chuo-e1', kind: 'building_wall', x: -14, z: -1.5, width: 1.2, depth: 8.8, height: 5.0, zone: 'chuo' },
  { id: 'mc-chuo-e2', kind: 'building_wall', x: -14, z: 15, width: 1.2, depth: 9, height: 5.0, zone: 'chuo' },
  // 中央棟 2F バルコニー＆美術室 (y = 3.4)
  { id: 'mc-chuo-2f', kind: 'upper_floor', x: -32, z: 6.5, width: 22, depth: 13, height: 3.4, baseY: 3.1, climbable: true, zone: 'chuo_2f' },
  { id: 'mc-chuo-stairs', kind: 'stairs', x: -46, z: 6.5, width: 6.5, depth: 4.8, height: 3.4, baseY: 0, slopeDir: 'px', climbable: true, zone: 'chuo_2f' },
  { id: 'mc-chuo-2f-rail', kind: 'wall', x: -21.5, z: 6.5, width: 0.6, depth: 11, height: 4.3, baseY: 3.4, zone: 'chuo_2f' },
  // 中央棟 1F Props (図書室・美術室・事務室)
  { id: 'mc-art-desk-1', kind: 'desk', x: -36, z: 1, width: 3.6, depth: 1.8, height: 1.05, climbable: true, zone: 'chuo' },
  { id: 'mc-art-desk-2', kind: 'desk', x: -36, z: 12, width: 3.6, depth: 1.8, height: 1.05, climbable: true, zone: 'chuo' },
  { id: 'mc-easel-1', kind: 'easel', x: -28, z: -2, width: 1.6, depth: 1.6, height: 1.95, zone: 'chuo' },
  { id: 'mc-bb-chuo', kind: 'blackboard', x: -48, z: 1, width: 0.7, depth: 4.6, height: 2.2, zone: 'chuo' },

  // --- 2. 中学棟 (South: x in [-34, 8], z in [22, 39]) ---
  { id: 'mc-jhs-w', kind: 'building_wall', x: -34, z: 30.1, width: 1.2, depth: 16.2, height: 5.4, zone: 'chugaku' },
  { id: 'mc-jhs-e', kind: 'building_wall', x: 8, z: 30.1, width: 1.2, depth: 16.2, height: 5.4, zone: 'chugaku' },
  { id: 'mc-jhs-s', kind: 'building_wall', x: -13, z: 38.8, width: 43.2, depth: 1.2, height: 5.6, zone: 'chugaku' },
  { id: 'mc-jhs-n1', kind: 'building_wall', x: -26.4, z: 22.6, width: 14, depth: 1.2, height: 4.6, zone: 'chugaku' },
  { id: 'mc-jhs-n2', kind: 'building_wall', x: 1.4, z: 22.6, width: 12, depth: 1.2, height: 4.6, zone: 'chugaku' },
  // 中学棟 2F コモンズデッキ (y = 3.4)
  { id: 'mc-jhs-2f', kind: 'upper_floor', x: -15, z: 31, width: 20, depth: 9, height: 3.4, baseY: 3.1, climbable: true, zone: 'chugaku_2f' },
  { id: 'mc-jhs-stairs', kind: 'stairs', x: -1.5, z: 31, width: 7.0, depth: 4.6, height: 3.4, baseY: 0, slopeDir: 'nx', climbable: true, zone: 'chugaku_2f' },
  { id: 'mc-jhs-desk1', kind: 'desk', x: -24, z: 28, width: 3.2, depth: 1.6, height: 1.0, climbable: true, zone: 'chugaku' },
  { id: 'mc-jhs-lock', kind: 'locker', x: -15, z: 37.2, width: 7.0, depth: 1.2, height: 1.8, zone: 'chugaku' },

  // --- 3. 高校棟 (East: x in [18, 52], z in [-4, 34]) ---
  { id: 'mc-hs-e', kind: 'building_wall', x: 51.8, z: 14.3, width: 1.2, depth: 38.2, height: 6.0, zone: 'koko' },
  { id: 'mc-hs-s', kind: 'building_wall', x: 35, z: 34, width: 34.8, depth: 1.2, height: 5.6, zone: 'koko' },
  { id: 'mc-hs-w1', kind: 'building_wall', x: 18.5, z: -1.0, width: 1.2, depth: 7, height: 5.2, zone: 'koko' },
  { id: 'mc-hs-w2', kind: 'building_wall', x: 18.5, z: 22.5, width: 1.2, depth: 17, height: 5.2, zone: 'koko' },
  { id: 'mc-hs-div', kind: 'building_wall', x: 35, z: 14, width: 18, depth: 1.1, height: 3.2, zone: 'koko' },
  // 高校棟 2F 教室デッキ (y = 3.4) + 階段 + 大体育館連絡ブリッジ
  { id: 'mc-hs-2f', kind: 'upper_floor', x: 35, z: 12, width: 18, depth: 24, height: 3.4, baseY: 3.1, climbable: true, zone: 'koko_2f' },
  { id: 'mc-hs-stairs', kind: 'stairs', x: 35, z: 28, width: 4.8, depth: 8.0, height: 3.4, baseY: 0, slopeDir: 'nz', climbable: true, zone: 'koko_2f' },
  { id: 'mc-hs-gym-bridge', kind: 'upper_floor', x: 35, z: -6.25, width: 7.5, depth: 12.5, height: 3.4, baseY: 3.1, climbable: true, zone: 'koko_2f' },
  { id: 'mc-hs-2f-rail', kind: 'wall', x: 26.3, z: 16.2, width: 0.6, depth: 11.0, height: 4.3, baseY: 3.4, zone: 'koko_2f' },
  { id: 'mc-hs-desk1', kind: 'desk', x: 31, z: 4, width: 3.4, depth: 1.7, height: 1.05, climbable: true, zone: 'koko' },
  { id: 'mc-hs-desk2', kind: 'desk', x: 43, z: 22, width: 3.4, depth: 1.7, height: 1.05, climbable: true, zone: 'koko' },
  { id: 'mc-hs-bb', kind: 'blackboard', x: 49.5, z: 4, width: 0.7, depth: 4.6, height: 2.2, zone: 'koko' },

  // --- 4. 大体育館 (North-East: x in [16, 52], z in [-38, -12]) ---
  { id: 'mc-gym-n', kind: 'building_wall', x: 34, z: -38.4, width: 36.8, depth: 1.2, height: 6.2, zone: 'gym' },
  { id: 'mc-gym-e', kind: 'building_wall', x: 51.8, z: -25.4, width: 1.2, depth: 24.8, height: 6.2, zone: 'gym' },
  { id: 'mc-gym-w1', kind: 'building_wall', x: 16.5, z: -32.3, width: 1.2, depth: 11, height: 5.4, zone: 'gym' },
  { id: 'mc-gym-s1', kind: 'building_wall', x: 23.5, z: -12.5, width: 14, depth: 1.2, height: 5.2, zone: 'gym' },
  { id: 'mc-gym-s2', kind: 'building_wall', x: 45.2, z: -12.5, width: 12, depth: 1.2, height: 5.2, zone: 'gym' },
  // 大体育館 2F 観客席デッキ (y = 3.4) + 西階段 + 東ステージ
  { id: 'mc-gym-2f', kind: 'upper_floor', x: 35, z: -32.5, width: 22, depth: 8, height: 3.4, baseY: 3.1, climbable: true, zone: 'gym_2f' },
  { id: 'mc-gym-stairs', kind: 'stairs', x: 20.5, z: -32.5, width: 7.0, depth: 4.6, height: 3.4, baseY: 0, slopeDir: 'px', climbable: true, zone: 'gym_2f' },
  { id: 'mc-gym-stage', kind: 'platform', x: 46, z: -24, width: 7.5, depth: 14, height: 1.3, climbable: true, zone: 'gym' },
  { id: 'mc-gym-hoop', kind: 'goal', x: 41.5, z: -24, width: 1.6, depth: 2.6, height: 4.0, zone: 'gym' },
  { id: 'mc-gym-tobi', kind: 'tobibako', x: 29, z: -22, width: 2.8, depth: 2.0, height: 1.35, climbable: true, zone: 'gym' },

  // --- 5. カフェテリア＆第1グラウンド (North-West: x in [-50, 12], z in [-38, -14]) ---
  { id: 'mc-cafe-1', kind: 'cafetable', x: -16, z: -17, width: 2.5, depth: 2.5, height: 1.05, climbable: true, zone: 'cafeteria' },
  { id: 'mc-cafe-2', kind: 'cafetable', x: -6, z: -17, width: 2.5, depth: 2.5, height: 1.05, climbable: true, zone: 'cafeteria' },
  { id: 'mc-net-g1', kind: 'net', x: 2, z: -30, width: 1.0, depth: 9.0, height: 1.15, zone: 'ground1' },
  { id: 'mc-bench-g1', kind: 'bench', x: -28, z: -33, width: 4.5, depth: 1.4, height: 0.9, climbable: true, zone: 'ground1' },
  { id: 'mc-mound-g1', kind: 'platform', x: -24, z: -26, width: 4.8, depth: 4.8, height: 0.65, climbable: true, zone: 'ground1' },

  // --- 6. 中庭＆交流館＆2F中央連絡ブリッジ (Center: x in [-14, 16], z in [-12, 18]) ---
  { id: 'mc-center-plat', kind: 'platform', x: 0, z: 2, width: 5.5, depth: 5.5, height: 0.85, climbable: true, zone: 'courtyard' },
  { id: 'mc-koryu-2f', kind: 'upper_floor', x: 7.5, z: -6, width: 9, depth: 9, height: 3.4, baseY: 3.1, climbable: true, zone: 'courtyard_2f' },
  { id: 'mc-koryu-stairs', kind: 'stairs', x: 7.5, z: 2, width: 4.2, depth: 7.0, height: 3.4, baseY: 0, slopeDir: 'nz', climbable: true, zone: 'courtyard_2f' },
  { id: 'mc-chuo-skybridge', kind: 'upper_floor', x: -11, z: 8.0, width: 20, depth: 4.4, height: 3.4, baseY: 3.1, climbable: true, zone: 'courtyard_2f' },
  { id: 'mc-center-skybridge', kind: 'upper_floor', x: 12.5, z: 8.0, width: 27, depth: 4.4, height: 3.4, baseY: 3.1, climbable: true, zone: 'courtyard_2f' },
  { id: 'mc-wall-n', kind: 'wall', x: -4, z: -8, width: 4.8, depth: 1.2, height: 1.45, zone: 'courtyard' },
  { id: 'mc-wall-s', kind: 'wall', x: 0, z: 14, width: 5.0, depth: 1.2, height: 1.45, zone: 'courtyard' },
];

export const STAGES: Record<StageId, StageSpec> = {
  chuo_courtyard: {
    id: 'chuo_courtyard',
    name: '中央棟・美術室＆中庭',
    subtitle: '2階バルコニー＆階段立体戦',
    description: '中央棟ピロティー＆2F美術室バルコニーと交流館2Fテラス・中庭を行き来できる立体マップ',
    width: 64,
    depth: 48,
    gridCols: 128,
    gridRows: 96,
    upperFloorY: 3.2,
    theme: 'courtyard',
    orangeSpawns: [
      { x: -26, z: -4.2, yaw: -Math.PI / 2 },
      { x: -26, z: 4.2, yaw: -Math.PI / 2 },
      { x: -22.5, z: -1.8, yaw: -Math.PI / 2 },
      { x: -22.5, z: 1.8, yaw: -Math.PI / 2 },
    ],
    cyanSpawns: [
      { x: 26, z: -4.2, yaw: Math.PI / 2 },
      { x: 26, z: 4.2, yaw: Math.PI / 2 },
      { x: 22.5, z: -1.8, yaw: Math.PI / 2 },
      { x: 22.5, z: 1.8, yaw: Math.PI / 2 },
    ],
    obstacles: CHUO_COURTYARD_OBSTACLES,
  },
  school_buildings: {
    id: 'school_buildings',
    name: '高校棟＆中学棟 校舎内',
    subtitle: '外周壁あり・1F/2F連絡ブリッジ戦',
    description: '教室・廊下・渡り廊下を囲む壁と4基の階段で1Fと2Fを駆け巡る屋内立体バトル！',
    width: 68,
    depth: 52,
    gridCols: 136,
    gridRows: 104,
    upperFloorY: 3.2,
    theme: 'indoor',
    orangeSpawns: [
      { x: -28.5, z: -2.4, yaw: -Math.PI / 2 },
      { x: -28.5, z: 2.4, yaw: -Math.PI / 2 },
      { x: -25.2, z: -4.2, yaw: -Math.PI / 2 },
      { x: -25.2, z: 4.2, yaw: -Math.PI / 2 },
    ],
    cyanSpawns: [
      { x: 28.5, z: -2.4, yaw: Math.PI / 2 },
      { x: 28.5, z: 2.4, yaw: Math.PI / 2 },
      { x: 25.2, z: -4.2, yaw: Math.PI / 2 },
      { x: 25.2, z: 4.2, yaw: Math.PI / 2 },
    ],
    obstacles: SCHOOL_BUILDINGS_OBSTACLES,
  },
  gym_hall: {
    id: 'gym_hall',
    name: '大体育館＆グリーンホール',
    subtitle: '2F観客席＆ステージ立体アリーナ',
    description: '室内壁に囲まれたアリーナ！2F観客席デッキと高台ステージからコートを見下ろして制圧しよう',
    width: 64,
    depth: 48,
    gridCols: 128,
    gridRows: 96,
    upperFloorY: 3.0,
    theme: 'gym',
    orangeSpawns: [
      { x: -26, z: -5.2, yaw: -Math.PI / 2 },
      { x: -26, z: 5.2, yaw: -Math.PI / 2 },
      { x: -22.5, z: -2.2, yaw: -Math.PI / 2 },
      { x: -22.5, z: 2.2, yaw: -Math.PI / 2 },
    ],
    cyanSpawns: [
      { x: 26, z: -5.2, yaw: Math.PI / 2 },
      { x: 26, z: 5.2, yaw: Math.PI / 2 },
      { x: 22.5, z: -9.5, yaw: Math.PI / 2 },
      { x: 22.5, z: 9.5, yaw: Math.PI / 2 },
    ],
    obstacles: GYM_HALL_OBSTACLES,
  },
  campus_grounds: {
    id: 'campus_grounds',
    name: '第1・第3グラウンド＆コート',
    subtitle: '開放的グラウンド＋クラブ棟2F',
    description: 'テニスコートと野球場を中心に、クラブ棟2Fデッキからも狙い撃てる広大ステージ',
    width: 68,
    depth: 50,
    gridCols: 136,
    gridRows: 100,
    upperFloorY: 2.8,
    theme: 'grounds',
    orangeSpawns: [
      { x: -29, z: -4.5, yaw: -Math.PI / 2 },
      { x: -29, z: 4.5, yaw: -Math.PI / 2 },
      { x: -25.5, z: -2.0, yaw: -Math.PI / 2 },
      { x: -25.5, z: 2.0, yaw: -Math.PI / 2 },
    ],
    cyanSpawns: [
      { x: 29, z: -4.5, yaw: Math.PI / 2 },
      { x: 29, z: 4.5, yaw: Math.PI / 2 },
      { x: 25.5, z: -2.0, yaw: Math.PI / 2 },
      { x: 25.5, z: 2.0, yaw: Math.PI / 2 },
    ],
    obstacles: CAMPUS_GROUNDS_OBSTACLES,
  },
  mega_campus: {
    id: 'mega_campus',
    name: '芝柏オールキャンパス巨大マップ',
    subtitle: '全校舎1F/2F＋中庭＋体育館＋第1G統合',
    description: '地図準拠の全校舎レイアウト！各棟の1F/2Fと渡り廊下ブリッジ・中庭・体育館・第1Gを完全一体化！',
    width: 108,
    depth: 80,
    gridCols: 162,
    gridRows: 120,
    upperFloorY: 3.4,
    theme: 'mega',
    orangeSpawns: [
      { x: -45, z: 12, yaw: -Math.PI / 2 },
      { x: -45, z: -1, yaw: -Math.PI / 2 },
      { x: -42, z: 8, yaw: -Math.PI / 2 },
      { x: -42, z: -4, yaw: -Math.PI / 2 },
    ],
    cyanSpawns: [
      { x: 45, z: 18, yaw: Math.PI / 2 },
      { x: 45, z: -2, yaw: Math.PI / 2 },
      { x: 41, z: 14, yaw: Math.PI / 2 },
      { x: 41, z: -6, yaw: Math.PI / 2 },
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
    { x: -9, z: -1.5, yaw: -Math.PI / 2 },
    { x: -9, z: 1.5, yaw: -Math.PI / 2 },
  ],
  cyanSpawns: [
    { x: -6, z: -2.5, yaw: -Math.PI / 2 },
    { x: -6, z: 2.5, yaw: -Math.PI / 2 },
    { x: -4.2, z: -1.5, yaw: -Math.PI / 2 },
    { x: -4.2, z: 1.5, yaw: -Math.PI / 2 },
  ],
  obstacles: [
    // Enclosed Classroom Perimeter Walls
    { id: 'wr-wall-n', kind: 'building_wall', x: 0, z: -10.5, width: 35, depth: 1.0, height: 4.5, zone: 'perimeter' },
    { id: 'wr-wall-s', kind: 'building_wall', x: 0, z: 10.5, width: 35, depth: 1.0, height: 4.5, zone: 'perimeter' },
    { id: 'wr-wall-w', kind: 'building_wall', x: -17.5, z: 0, width: 1.0, depth: 20, height: 4.5, zone: 'perimeter' },
    { id: 'wr-wall-e', kind: 'building_wall', x: 17.5, z: 0, width: 1.0, depth: 20, height: 4.5, zone: 'perimeter' },

    // West Classroom zone (x < 2.0): Blackboard, Teacher & Student Desks, Lockers
    { id: 'wr-bb', kind: 'blackboard', x: -16.2, z: 0, width: 0.7, depth: 5.5, height: 2.3, zone: 'classroom' },
    { id: 'wr-teacher', kind: 'desk', x: -13.2, z: 0, width: 1.8, depth: 3.4, height: 1.0, climbable: true, zone: 'classroom' },
    { id: 'wr-desk-nw', kind: 'desk', x: -8.5, z: -5.2, width: 2.6, depth: 1.6, height: 0.95, climbable: true, zone: 'classroom' },
    { id: 'wr-desk-sw', kind: 'desk', x: -8.5, z: 5.2, width: 2.6, depth: 1.6, height: 0.95, climbable: true, zone: 'classroom' },
    { id: 'wr-desk-ne', kind: 'desk', x: -3.2, z: -5.2, width: 2.6, depth: 1.6, height: 0.95, climbable: true, zone: 'classroom' },
    { id: 'wr-desk-se', kind: 'desk', x: -3.2, z: 5.2, width: 2.6, depth: 1.6, height: 0.95, climbable: true, zone: 'classroom' },
    { id: 'wr-lock-n', kind: 'locker', x: -9.0, z: -9.2, width: 6.5, depth: 1.1, height: 1.8, zone: 'classroom' },
    { id: 'wr-lock-s', kind: 'locker', x: -9.0, z: 9.2, width: 6.5, depth: 1.1, height: 1.8, zone: 'classroom' },

    // Dividing doorway wall between Classroom (West) and Practice Zone (East), open center z in [-3.8, 3.8]
    { id: 'wr-div-n', kind: 'building_wall', x: 2.0, z: -7.0, width: 1.0, depth: 6.0, height: 3.8, zone: 'divider' },
    { id: 'wr-div-s', kind: 'building_wall', x: 2.0, z: 7.0, width: 1.0, depth: 6.0, height: 3.8, zone: 'divider' },

    // East Adjacent Weapon Practice Zone (x >= 2.0)
    { id: 'wr-prac-plat', kind: 'platform', x: 9.5, z: 0, width: 3.8, depth: 3.8, height: 0.75, climbable: true, zone: 'practice' },
    { id: 'wr-prac-tobi', kind: 'tobibako', x: 13.8, z: -5.2, width: 2.4, depth: 1.8, height: 1.3, climbable: true, zone: 'practice' },
    { id: 'wr-prac-easel', kind: 'easel', x: 14.5, z: 5.2, width: 1.6, depth: 1.6, height: 1.95, zone: 'practice' },
    { id: 'wr-prac-wall', kind: 'wall', x: 6.2, z: -4.8, width: 1.1, depth: 3.4, height: 1.35, zone: 'practice' },
  ],
};
