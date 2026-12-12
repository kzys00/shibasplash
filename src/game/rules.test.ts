import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CPU_LEVEL_SPECS,
  DEFAULT_CONTROL_SETTINGS,
  DEFAULT_TEAM_PALETTE,
  KEY_PAINT_CONTROL_PRESET,
  MAX_ROOM_PLAYERS,
  TEAM_COLORS,
  TurfGrid,
  applyActiveTeamPalette,
  areAllHumansReady,
  assignBalancedTeam,
  buildCpuMembers,
  canDamagePlayersInPhase,
  canFireInWaitingRoom,
  decideCpuAction,
  determineWinner,
  formatInputBindingLabel,
  generateRoomCode,
  getSupportHeightAt,
  isControlActionHeld,
  isPointBlockedByObstacle,
  matchesControlBinding,
  normalizeRoomCode,
  pickRandomTeamPalette,
  randomizeTeamsForMatch,
  resolveObstacleCollision,
  selectNextHost,
  shouldFadeCeilingForView,
  stepPlayerState,
} from './rules';
import { STAGE_LIST, WAITING_CLASSROOM_STAGE, getStageSpec } from './stages';
import type { PlayerState, RosterMember } from './types';
import { WEAPON_LIST, getWeaponSpec } from './weapons';

function makePlayer(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    id: 'p1',
    name: 'Player 1',
    team: 'orange',
    weapon: 'pen_shooter',
    isCpu: false,
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    grounded: true,
    coyoteTimer: 0.1,
    yaw: 0,
    pitch: 0,
    hp: 100,
    maxHp: 100,
    ink: 50,
    maxInk: 100,
    specialCharge: 0,
    specialActiveTimer: 0,
    submerging: false,
    shooting: false,
    alive: true,
    respawnTimer: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    paintedCells: 0,
    splats: 0,
    joinedAt: 1,
    ...overrides,
  };
}

test('All 5 campus stages exist with valid spawns, bounds, and TurfGrid sizing', () => {
  assert.equal(STAGE_LIST.length, 5);
  for (const stage of STAGE_LIST) {
    const turf = new TurfGrid(stage);
    turf.reset(stage);
    const stats = turf.getStats();
    assert.ok(stats.totalPaintable > 2000, `${stage.id} should have large paintable area`);
    assert.ok(stats.orangeCells > 0 && stats.cyanCells > 0, `${stage.id} spawns should pre-paint pads`);
  }
  const mega = getStageSpec('mega_campus');
  assert.ok(mega.width >= 100 && mega.depth >= 75);
});

test('All 5 stationery weapons have distinct specs and roller includes trail radius', () => {
  assert.equal(WEAPON_LIST.length, 5);
  const roller = getWeaponSpec('marker_roller');
  const charger = getWeaponSpec('paint_charger');
  const dualies = getWeaponSpec('stamp_dualies');
  assert.ok((roller.rollerTrailRadius ?? 0) > 1.2);
  assert.ok(charger.damage >= 70 && charger.speed > 35);
  assert.ok(dualies.pellets === 2 && dualies.moveSpeedMult > 1.05);
});

test('TurfGrid paints cells, overwrites opponent ink, and computes winner', () => {
  const stage = getStageSpec('chuo_courtyard');
  const emptyStage = { ...stage, obstacles: [] };
  const turf = new TurfGrid(emptyStage);
  const first = turf.paintCircle(0, 0, 2.5, 'orange');
  assert.ok(first > 0);
  const flipped = turf.paintCircle(0, 0, 2.5, 'cyan');
  assert.equal(flipped, first);
  assert.equal(determineWinner(turf.getStats()), 'cyan');
});

test('Player jumps onto climbable platform and submerge heals & boosts speed on own ink', () => {
  const stage = getStageSpec('chuo_courtyard');
  const jumper = makePlayer({ x: 0, y: 0, z: 0, grounded: true });
  const jumpRes = stepPlayerState(
    jumper,
    { moveX: 0, moveZ: 0, submergeHeld: false, shootHeld: false, jumpJustPressed: true },
    null,
    0.05,
    stage,
  );
  assert.equal(jumpRes.jumped, true);
  assert.ok(jumper.y > 0 && jumper.vy > 0);

  const swimmer = makePlayer({ team: 'orange', ink: 20, hp: 60, x: -20, z: 0 });
  stepPlayerState(
    swimmer,
    { moveX: 1, moveZ: 0, submergeHeld: true, shootHeld: false },
    'orange',
    0.5,
    stage,
  );
  assert.ok(swimmer.ink > 40);
  assert.ok(swimmer.hp > 70);
  assert.ok(swimmer.vx > 9.0);
});

test('Obstacle collision pushes player outside non-climbable wall and clamps to stage bounds', () => {
  const stage = getStageSpec('school_buildings');
  const wall = stage.obstacles.find((o) => o.kind === 'building_wall')!;
  const resolved = resolveObstacleCollision(wall.x, 0, wall.z, 0.52, stage);
  const insideX = Math.abs(resolved.x - wall.x) < wall.width * 0.5;
  const insideZ = Math.abs(resolved.z - wall.z) < wall.depth * 0.5;
  assert.equal(insideX && insideZ, false);

  const clamped = resolveObstacleCollision(999, 0, -999, 0.52, stage);
  assert.ok(clamped.x <= stage.width * 0.5 - 0.52);
  assert.ok(clamped.z >= -stage.depth * 0.5 + 0.52);
});

test('Host migration, room codes, balanced CPUs, and CPU AI across stages', () => {
  const code = generateRoomCode();
  assert.equal(code.length, 6);
  assert.equal(normalizeRoomCode('ab-12!cd'), 'AB12CD');

  const members: RosterMember[] = [
    { id: 'cpu-1', name: 'カイ', team: 'cyan', weapon: 'marker_roller', ready: true, isHost: false, isCpu: true, joinedAt: 1 },
    { id: 'peer-b', name: 'B', team: 'cyan', weapon: 'pen_shooter', ready: true, isHost: false, isCpu: false, joinedAt: 200 },
    { id: 'peer-a', name: 'A', team: 'orange', weapon: 'paint_charger', ready: false, isHost: false, isCpu: false, joinedAt: 100 },
  ];
  assert.equal(selectNextHost(members)?.id, 'peer-a');
  assert.equal(areAllHumansReady(members), false);
  members[2].ready = true;
  assert.equal(areAllHumansReady(members), true);

  const humans = [members[2]];
  assert.equal(assignBalancedTeam(humans), 'cyan');
  const cpus = buildCpuMembers(humans, 3);
  assert.equal(cpus.length, 3);

  const stage = getStageSpec('mega_campus');
  const turf = new TurfGrid(stage);
  turf.paintCircle(0, 0, 3, 'orange');
  const cpu = makePlayer({ id: 'cpu-1', team: 'orange', isCpu: true, ink: 8, x: 0, z: 0 });
  const dec = decideCpuAction(cpu, [cpu], turf, stage, 1.0);
  assert.equal(dec.submerge, true);
});

test('Waiting classroom blocks weapons inside chat zone, allows practice zone, and blocks kills', () => {
  assert.ok(WAITING_CLASSROOM_STAGE.obstacles.some((o) => o.kind === 'blackboard'));
  assert.equal(canFireInWaitingRoom(-8), false);
  assert.equal(canFireInWaitingRoom(0), false);
  assert.equal(canFireInWaitingRoom(6.5), true);
  assert.equal(canDamagePlayersInPhase('waiting_room'), false);
  assert.equal(canDamagePlayersInPhase('playing'), true);
});

test('Mouse look expands downward pitch and pointer lock activates in waiting_room and playing only', async () => {
  const { applyMouseLookDelta, shouldRequestPointerLockOnMouseDown } = await import('./rules');
  const looked = applyMouseLookDelta(0, 0, 100, -500);
  assert.ok(looked.yaw < 0);
  assert.equal(looked.pitch, 0.58);

  const lookedDown = applyMouseLookDelta(0, 0, -50, 999);
  assert.ok(lookedDown.yaw > 0);
  assert.equal(lookedDown.pitch, -0.88);

  assert.equal(shouldRequestPointerLockOnMouseDown('playing', 0), true);
  assert.equal(shouldRequestPointerLockOnMouseDown('waiting_room', 0), true);
  assert.equal(shouldRequestPointerLockOnMouseDown('waiting_room', 2), false);
  assert.equal(shouldRequestPointerLockOnMouseDown('weapon_select', 0), false);
  assert.equal(shouldRequestPointerLockOnMouseDown('title', 0), false);
  assert.equal(shouldRequestPointerLockOnMouseDown('host_setup', 0), false);
});

test('Multi-floor stages allow walking under 2F decks, climbing stairs, and painting 2F floors', () => {
  const stage = getStageSpec('school_buildings');
  const upperDeck = stage.obstacles.find((o) => o.kind === 'upper_floor')!;
  const stairs = stage.obstacles.find((o) => o.kind === 'stairs')!;
  assert.ok(upperDeck && stairs);

  // Walking at y=0 directly under a 2F upper_floor (baseY=2.9) is NOT blocked
  const underPos = resolveObstacleCollision(upperDeck.x, 0, upperDeck.z, 0.52, stage);
  assert.equal(underPos.x, upperDeck.x);
  assert.equal(underPos.z, upperDeck.z);

  // Midpoint of staircase gives positive elevated support height
  const stairSupport = getSupportHeightAt(stairs.x, stairs.z, 2.0, stage.obstacles);
  assert.ok(stairSupport > 1.0 && stairSupport < stairs.height);

  // TurfGrid tracks Layer 1 (2F) independently from Layer 0 (1F)
  const turf = new TurfGrid(stage);
  turf.reset(stage);
  const painted2F = turf.paintCircle(upperDeck.x, upperDeck.z, 2.5, 'orange', 1);
  assert.ok(painted2F > 0);
  assert.equal(turf.getCellTeamAt(upperDeck.x, upperDeck.z, upperDeck.height), 'orange');
  assert.equal(turf.getCellTeamAt(upperDeck.x, upperDeck.z, 0), null);

  // Point inside an enclosed perimeter building_wall reports blocked = true
  const perimeterWall = stage.obstacles.find((o) => o.id === 'sb-outer-n')!;
  const blockRes = isPointBlockedByObstacle(perimeterWall.x, 1.5, perimeterWall.z, stage.obstacles);
  assert.equal(blockRes.blocked, true);
  assert.equal(blockRes.hitObstacle?.id, 'sb-outer-n');
});

test('Local ceiling fade triggers only when player is underneath or occluded by upper_floor', () => {
  const stage = getStageSpec('school_buildings');
  const upperDeck = stage.obstacles.find((o) => o.kind === 'upper_floor')!;
  assert.ok(upperDeck);

  // Player standing under 2F deck with overhead camera -> should fade ceiling locally
  assert.equal(
    shouldFadeCeilingForView(
      upperDeck.x,
      5.5,
      upperDeck.z + 6,
      upperDeck.x,
      0,
      upperDeck.z,
      upperDeck,
    ),
    true,
  );

  // Player standing on TOP of 2F deck -> must stay opaque
  assert.equal(
    shouldFadeCeilingForView(
      upperDeck.x,
      6.5,
      upperDeck.z + 6,
      upperDeck.x,
      upperDeck.height,
      upperDeck.z,
      upperDeck,
    ),
    false,
  );

  // Player far away outdoors -> unobstructed
  assert.equal(
    shouldFadeCeilingForView(0, 4.5, 16, 0, 0, 10, upperDeck),
    false,
  );
});

test('Teams and team color palettes randomize every match while staying balanced', () => {
  const humans: RosterMember[] = [
    { id: 'h1', name: 'P1', team: 'orange', weapon: 'pen_shooter', ready: true, isHost: true, isCpu: false, joinedAt: 1 },
    { id: 'h2', name: 'P2', team: 'orange', weapon: 'marker_roller', ready: true, isHost: false, isCpu: false, joinedAt: 2 },
    { id: 'h3', name: 'P3', team: 'cyan', weapon: 'paint_charger', ready: true, isHost: false, isCpu: false, joinedAt: 3 },
  ];

  // Different RNG streams produce balanced rosters with mixed assignments
  let seedA = 0.1;
  const rA = randomizeTeamsForMatch(humans, 1, () => {
    seedA = (seedA * 9301 + 49297) % 233280 / 233280;
    return seedA;
  });
  let seedB = 0.85;
  const rB = randomizeTeamsForMatch(humans, 1, () => {
    seedB = (seedB * 7919 + 12345) % 104729 / 104729;
    return seedB;
  });

  for (const r of [rA, rB]) {
    assert.equal(r.length, 4);
    const orangeCount = r.filter((m) => m.team === 'orange').length;
    const cyanCount = r.filter((m) => m.team === 'cyan').length;
    assert.equal(orangeCount, 2);
    assert.equal(cyanCount, 2);
  }

  // Palette randomizer avoids repeating the previous palette ID and updates TEAM_COLORS
  const nextPalette = pickRandomTeamPalette(DEFAULT_TEAM_PALETTE.id, () => 0.25);
  assert.notEqual(nextPalette.id, DEFAULT_TEAM_PALETTE.id);
  applyActiveTeamPalette(nextPalette);
  assert.equal(TEAM_COLORS.orange.hex, nextPalette.orange.hex);
  assert.equal(TEAM_COLORS.cyan.label, nextPalette.cyan.label);

  // Restore default palette
  applyActiveTeamPalette(DEFAULT_TEAM_PALETTE);
});

test('Weapon balance tones down Stamp Dualies DPS and stages support 8 players (4 spawns per team)', () => {
  assert.equal(MAX_ROOM_PLAYERS, 8);
  const shooter = getWeaponSpec('pen_shooter');
  const dualies = getWeaponSpec('stamp_dualies');
  const shooterDps = (shooter.damage * shooter.pellets) / shooter.cooldownSec;
  const dualiesDps = (dualies.damage * dualies.pellets) / dualies.cooldownSec;
  // Dualies were nerfed from ~444 DPS down to stay within balanced parity of shooter
  assert.ok(dualiesDps < 260, `Expected nerfed Stamp Dualies DPS < 260, got ${dualiesDps}`);
  assert.ok(Math.abs(dualiesDps - shooterDps) / shooterDps < 0.25);

  for (const stage of STAGE_LIST) {
    assert.ok(stage.orangeSpawns.length >= 4, `${stage.id} needs >= 4 orange spawns`);
    assert.ok(stage.cyanSpawns.length >= 4, `${stage.id} needs >= 4 cyan spawns`);
  }

  const soloHuman: RosterMember[] = [
    { id: 'h1', name: 'P1', team: 'orange', weapon: 'pen_shooter', ready: true, isHost: true, isCpu: false, joinedAt: 1 },
  ];
  const sevenCpus = buildCpuMembers(soloHuman, 7);
  assert.equal(sevenCpus.length, 7);
  const fullMatch = randomizeTeamsForMatch(soloHuman, 99);
  assert.equal(fullMatch.length, 8);
  assert.equal(fullMatch.filter((m) => m.team === 'orange').length, 4);
  assert.equal(fullMatch.filter((m) => m.team === 'cyan').length, 4);
});

test('CPU difficulty levels scale gently and Gemini tactical orders guide CPU movement', () => {
  assert.ok(CPU_LEVEL_SPECS.easy.cooldownMult > CPU_LEVEL_SPECS.normal.cooldownMult);
  assert.ok(CPU_LEVEL_SPECS.normal.cooldownMult > CPU_LEVEL_SPECS.hard.cooldownMult);
  assert.ok(CPU_LEVEL_SPECS.easy.aimJitterRad > CPU_LEVEL_SPECS.hard.aimJitterRad);
  assert.ok(CPU_LEVEL_SPECS.hard.cooldownMult >= 1.4);

  const stage = getStageSpec('school_buildings');
  const turf = new TurfGrid(stage);
  const cpu = makePlayer({
    id: 'cpu-1',
    team: 'orange',
    isCpu: true,
    ink: 80,
    x: 0,
    z: 0,
    vx: 4,
    vz: 2,
    aiOrder: {
      id: 'cpu-1',
      mode: 'paint_flank',
      targetX: 18,
      targetZ: 8,
      prefer2F: false,
      reason: 'flank east wing',
    },
  });
  const dec = decideCpuAction(cpu, [cpu], turf, stage, 1.0, 'easy', 0.05);
  assert.ok(dec.moveX > 0 && dec.moveZ > 0);
});

test('Control settings allow remapping shooting from MouseLeft to keyboard keys', () => {
  const heldDefault = isControlActionHeld(
    DEFAULT_CONTROL_SETTINGS.shoot,
    DEFAULT_CONTROL_SETTINGS.shootAlt,
    new Set(),
    true,
    false,
  );
  assert.equal(heldDefault, true);

  const heldKeyPresetWithClickOnly = isControlActionHeld(
    KEY_PAINT_CONTROL_PRESET.shoot,
    KEY_PAINT_CONTROL_PRESET.shootAlt,
    new Set(),
    true,
    false,
  );
  assert.equal(heldKeyPresetWithClickOnly, false);

  const heldKeyPresetWithJ = isControlActionHeld(
    KEY_PAINT_CONTROL_PRESET.shoot,
    KEY_PAINT_CONTROL_PRESET.shootAlt,
    new Set(['KeyJ']),
    false,
    false,
  );
  assert.equal(heldKeyPresetWithJ, true);
  assert.equal(matchesControlBinding('KeyJ', KEY_PAINT_CONTROL_PRESET.shoot, null), true);
  assert.equal(formatInputBindingLabel('KeyJ'), 'J');
  assert.equal(formatInputBindingLabel('MouseLeft'), '左クリック');
});


