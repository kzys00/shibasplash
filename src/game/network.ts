import Peer, { type DataConnection } from 'peerjs';
import {
  DEFAULT_TEAM_PALETTE,
  MAX_ROOM_PLAYERS,
  PRIVATE_ROOM_PREFIX,
  QUICKPLAY_ROOM_PREFIX,
  applyActiveTeamPalette,
  assignBalancedTeam,
  buildCpuMembers,
  decodeTurfRle,
  encodeTurfRle,
  generateRoomCode,
  normalizeRoomCode,
  pickRandomTeamPalette,
  randomizeTeamsForMatch,
  selectNextHost,
  selectQuickPlayAction,
  type CompactPaintTuple,
  type CompactPlayerTuple,
  type CompactShootTuple,
  type QuickPlaySlotProbe,
} from './rules';
import type {
  ChatMessage,
  CpuLevel,
  LobbyStage,
  MatchConfig,
  RosterMember,
  RoomMode,
  StageId,
  TeamId,
  TeamPalette,
  WeaponId,
} from './types';

export type NetPacket =
  | {
      type: 'hello';
      name: string;
      weapon: WeaponId;
      joinedAt: number;
      peerId: string;
    }
  | {
      type: 'probe';
    }
  | {
      type: 'probe_reply';
      humanCount: number;
      maxPlayers: number;
      inMatch: boolean;
    }
  | {
      type: 'welcome';
      assignedTeam: TeamId;
      roster: RosterMember[];
      config: MatchConfig;
      lobbyStage: LobbyStage;
      inMatch: boolean;
      timeRemaining: number;
      teamPalette?: TeamPalette;
      turfCells?: number[];
      upperTurfCells?: number[];
      turfRle?: number[];
      upperTurfRle?: number[];
      turfLen?: number;
      upperTurfLen?: number;
      chatHistory: ChatMessage[];
    }
  | {
      type: 'room_full';
    }
  | {
      type: 'roster_update';
      roster: RosterMember[];
      config: MatchConfig;
      hostId: string;
      lobbyStage: LobbyStage;
      teamPalette?: TeamPalette;
    }
  | {
      type: 'weapon_change';
      id: string;
      weapon: WeaponId;
    }
  | {
      type: 'ready_change';
      id: string;
      ready: boolean;
    }
  | {
      type: 'match_start';
      config: MatchConfig;
      roster: RosterMember[];
      timeRemaining: number;
      teamPalette?: TeamPalette;
    }
  | {
      type: 'player_state';
      id: string;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      yaw: number;
      pitch: number;
      hp: number;
      ink: number;
      weapon: WeaponId;
      specialActive: boolean;
      submerging: boolean;
      shooting: boolean;
      alive: boolean;
      splats: number;
      paintedCells: number;
    }
  | {
      type: 'players_batch';
      states: CompactPlayerTuple[];
    }
  | {
      type: 'shoot_event';
      id: string;
      team: TeamId;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
      paintRadius: number;
      damage: number;
      gravity: number;
      life: number;
    }
  | {
      type: 'shoot_batch';
      shots: CompactShootTuple[];
    }
  | {
      type: 'bomb_event';
      ownerId: string;
      team: TeamId;
      x: number;
      y: number;
      z: number;
      vx: number;
      vy: number;
      vz: number;
    }
  | {
      type: 'special_event';
      id: string;
      team: TeamId;
    }
  | {
      type: 'nice_event';
      senderId: string;
      senderName: string;
      team: TeamId;
    }
  | {
      type: 'paint_event';
      x: number;
      y?: number;
      z: number;
      radius: number;
      team: TeamId;
    }
  | {
      type: 'paint_batch';
      splats: CompactPaintTuple[];
    }
  | {
      type: 'damage_event';
      targetId: string;
      attackerId: string;
      amount: number;
    }
  | {
      type: 'timer_sync';
      timeRemaining: number;
    }
  | {
      type: 'turf_sync';
      cells?: number[];
      upperCells?: number[];
      turfRle?: number[];
      upperTurfRle?: number[];
      turfLen?: number;
      upperTurfLen?: number;
    }
  | {
      type: 'chat';
      message: ChatMessage;
    }
  | {
      type: 'match_end';
      orangeCells: number;
      cyanCells: number;
    }
  | {
      type: 'host_claim';
      newHostId: string;
      roster: RosterMember[];
    }
  | {
      type: 'ping';
      t: number;
    };

export interface NetworkCallbacks {
  onStatus: (statusText: string) => void;
  onLobbyState: (info: {
    connected: boolean;
    isHost: boolean;
    roomCode: string;
    mode: RoomMode;
    localPeerId: string;
    roster: RosterMember[];
    config: MatchConfig;
    lobbyStage: LobbyStage;
    inMatch: boolean;
    teamPalette: TeamPalette;
  }) => void;
  onPacket: (packet: NetPacket, fromPeerId: string) => void;
  onChat: (message: ChatMessage) => void;
  onMatchStart: (
    config: MatchConfig,
    roster: RosterMember[],
    timeRemaining: number,
    turfSnapshot?: { cells: Uint8Array; upperCells?: Uint8Array },
    teamPalette?: TeamPalette,
  ) => void;
  onError: (message: string) => void;
}

const PEER_OPTIONS = {
  host: '0.peerjs.com',
  port: 443,
  secure: true,
  path: '/',
  debug: 0,
};

export class PeerNetworkManager {
  private peer: Peer | null = null;
  private connections = new Map<string, DataConnection>();
  private hostConn: DataConnection | null = null;
  private callbacks: NetworkCallbacks;

  localPeerId = '';
  localName = 'プレイヤー';
  localWeapon: WeaponId = 'pen_shooter';
  localJoinedAt = Date.now();
  isHost = false;
  roomCode = '';
  mode: RoomMode = 'solo';
  lobbyStage: LobbyStage = 'weapon_select';
  inMatch = false;
  timeRemaining = 90;

  roster: RosterMember[] = [];
  config: MatchConfig = {
    stageId: 'chuo_courtyard',
    durationSec: 90,
    cpuCount: 0,
    cpuLevel: 'normal',
    mode: 'solo',
  };
  teamPalette: TeamPalette = DEFAULT_TEAM_PALETTE;
  chatHistory: ChatMessage[] = [];
  private currentTurfProvider: (() => { cells: Uint8Array; upperCells?: Uint8Array }) | null = null;
  private heartbeatTimer: number | null = null;
  private lastHostSeenAt = 0;
  private destroyed = false;

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
  }

  setTurfProvider(fn: () => { cells: Uint8Array; upperCells?: Uint8Array }): void {
    this.currentTurfProvider = fn;
  }

  setPlayerName(name: string): void {
    this.localName = name.trim().slice(0, 12) || 'プレイヤー';
  }

  setLocalWeapon(weapon: WeaponId): void {
    this.localWeapon = weapon;
    if (this.roster.length === 0) return;
    this.roster = this.roster.map((m) =>
      m.id === this.localPeerId ? { ...m, weapon } : m,
    );
    if (this.mode === 'solo') {
      this.emitLobby();
      return;
    }
    if (this.isHost) {
      this.broadcastRoster();
      this.emitLobby();
    } else if (this.hostConn && this.hostConn.open) {
      this.emitLobby();
      this.hostConn.send({ type: 'weapon_change', id: this.localPeerId, weapon } satisfies NetPacket);
    }
  }

  setLocalReady(ready: boolean): void {
    if (this.roster.length === 0) return;
    this.roster = this.roster.map((m) =>
      m.id === this.localPeerId ? { ...m, ready } : m,
    );

    if (this.isHost || this.mode === 'solo') {
      this.lobbyStage = ready ? 'host_setup' : 'weapon_select';
      if (this.mode !== 'solo') {
        this.broadcastRoster();
      }
      this.emitLobby();
    } else if (this.hostConn && this.hostConn.open) {
      this.lobbyStage = ready ? 'waiting_room' : 'weapon_select';
      this.emitLobby();
      this.hostConn.send({ type: 'ready_change', id: this.localPeerId, ready } satisfies NetPacket);
    }
  }

  enterSoloLobby(playerName: string, weapon: WeaponId = this.localWeapon): void {
    this.disconnect();
    this.destroyed = false;
    this.setPlayerName(playerName);
    this.localWeapon = weapon;
    this.mode = 'solo';
    this.isHost = true;
    this.localPeerId = 'local-player';
    this.localJoinedAt = Date.now();
    this.roomCode = 'SOLO';
    this.lobbyStage = 'weapon_select';
    this.inMatch = false;
    this.config = {
      stageId: 'chuo_courtyard',
      durationSec: 90,
      cpuCount: 0,
      cpuLevel: 'normal',
      mode: 'solo',
    };

    const human: RosterMember = {
      id: this.localPeerId,
      name: this.localName,
      team: 'orange',
      weapon,
      ready: false,
      isHost: true,
      isCpu: false,
      joinedAt: this.localJoinedAt,
    };
    const cpus = buildCpuMembers([human], this.config.cpuCount);
    this.roster = [human, ...cpus];
    this.emitLobby();
  }

  startSolo(
    playerName: string,
    stageId: StageId = 'chuo_courtyard',
    weapon: WeaponId = 'pen_shooter',
    durationSec = 90,
    cpuCount = 0,
    cpuLevel: CpuLevel = 'normal',
  ): void {
    this.disconnect();
    this.destroyed = false;
    this.setPlayerName(playerName);
    this.localWeapon = weapon;
    this.mode = 'solo';
    this.isHost = true;
    this.localPeerId = 'local-player';
    this.localJoinedAt = Date.now();
    this.roomCode = 'SOLO';
    this.lobbyStage = 'waiting_room';
    this.config = { stageId, durationSec, cpuCount, cpuLevel, mode: 'solo' };

    const human: RosterMember = {
      id: this.localPeerId,
      name: this.localName,
      team: 'orange',
      weapon,
      ready: true,
      isHost: true,
      isCpu: false,
      joinedAt: this.localJoinedAt,
    };
    this.teamPalette = applyActiveTeamPalette(pickRandomTeamPalette(this.teamPalette.id));
    this.roster = randomizeTeamsForMatch([human], cpuCount);
    this.inMatch = true;
    this.timeRemaining = durationSec;
    this.emitLobby();
    this.callbacks.onMatchStart(this.config, this.roster, durationSec, undefined, this.teamPalette);
  }

  async createPrivateRoom(playerName: string, weapon: WeaponId = this.localWeapon): Promise<void> {
    this.disconnect();
    this.destroyed = false;
    this.setPlayerName(playerName);
    this.localWeapon = weapon;
    this.mode = 'private';
    const code = generateRoomCode();
    const peerId = `${PRIVATE_ROOM_PREFIX}${code}`;
    this.callbacks.onStatus(`ルーム「${code}」を作成中...`);

    try {
      await this.initPeerAsHost(peerId, code, 'private');
    } catch {
      this.callbacks.onError('ルーム作成に失敗しました。もう一度お試しください。');
    }
  }

  async joinPrivateRoom(rawCode: string, playerName: string, weapon: WeaponId = this.localWeapon): Promise<void> {
    const code = normalizeRoomCode(rawCode);
    if (code.length < 4) {
      this.callbacks.onError('ルームコードを4文字以上で入力してください。');
      return;
    }
    this.disconnect();
    this.destroyed = false;
    this.setPlayerName(playerName);
    this.localWeapon = weapon;
    this.mode = 'private';
    this.roomCode = code;
    const targetHostId = `${PRIVATE_ROOM_PREFIX}${code}`;
    this.callbacks.onStatus(`ルーム「${code}」に接続中...`);

    try {
      const peer = await this.openClientPeer();
      const conn = peer.connect(targetHostId, { reliable: true });
      await this.attachToHostConnection(conn, targetHostId, code, 'private');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'ルームが見つかりませんでした。';
      this.callbacks.onError(msg);
      this.disconnect();
    }
  }

  async joinQuickPlay(playerName: string, weapon: WeaponId = this.localWeapon): Promise<void> {
    this.disconnect();
    this.destroyed = false;
    this.setPlayerName(playerName);
    this.localWeapon = weapon;
    this.mode = 'quickplay';
    this.callbacks.onStatus('空きルームを検索中...');

    const maxSlots = 6;
    let probePeer: Peer | null = null;
    try {
      probePeer = await this.openClientPeer();
    } catch {
      this.callbacks.onError('PeerServer Cloud への接続に失敗しました。通信環境をご確認ください。');
      return;
    }

    const slotIndices = Array.from({ length: maxSlots }, (_, i) => i);
    const probes: QuickPlaySlotProbe[] = await Promise.all(
      slotIndices.map(async (slot) => {
        const candidateHostId = `${QUICKPLAY_ROOM_PREFIX}${slot}`;
        const res = await this.probeHostSlot(probePeer!, candidateHostId);
        return {
          slot,
          status: res.status,
          humanCount: res.humanCount,
          maxPlayers: res.maxPlayers,
        };
      }),
    );

    if (this.destroyed) {
      probePeer.destroy();
      return;
    }

    const MAX_ATTEMPTS = maxSlots * 2;
    for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
      if (this.destroyed) {
        probePeer?.destroy();
        return;
      }

      const decision = selectQuickPlayAction(probes);
      if (decision.action === 'all_full') {
        break;
      }

      const slot = decision.slot;
      const candidateHostId = `${QUICKPLAY_ROOM_PREFIX}${slot}`;

      if (decision.action === 'join') {
        if (!probePeer) {
          try {
            probePeer = await this.openClientPeer();
          } catch {
            break;
          }
        }
        this.callbacks.onStatus(`ルーム #${slot + 1} に参加中...`);
        try {
          const conn = probePeer.connect(candidateHostId, { reliable: true });
          await this.attachToHostConnection(conn, candidateHostId, `QP-${slot + 1}`, 'quickplay');
          return;
        } catch (err) {
          this.hostConn = null;
          const msg = err instanceof Error ? err.message : '';
          const entry = probes.find((p) => p.slot === slot);
          if (entry) {
            entry.status = msg.includes('満員') ? 'full' : 'unavailable';
          }
          continue;
        }
      }

      // Only create a new room when NO open rooms exist (all existing rooms reached MAX_ROOM_PLAYERS or none exist)
      if (decision.action === 'create') {
        probePeer?.destroy();
        probePeer = null;
        this.peer = null;
        this.callbacks.onStatus(`新しいルーム #${slot + 1} を作成中...`);
        try {
          await this.initPeerAsHost(candidateHostId, `QP-${slot + 1}`, 'quickplay');
          return;
        } catch (err) {
          const errType = (err as { type?: string } | null)?.type;
          try {
            probePeer = await this.openClientPeer();
          } catch {
            break;
          }
          if (errType === 'unavailable-id') {
            await new Promise((r) => window.setTimeout(r, 200));
            const recheck = await this.probeHostSlot(probePeer, candidateHostId);
            const entry = probes.find((p) => p.slot === slot);
            if (entry) {
              entry.status = recheck.status;
              entry.humanCount = recheck.humanCount;
              entry.maxPlayers = recheck.maxPlayers;
            }
          } else {
            const entry = probes.find((p) => p.slot === slot);
            if (entry) entry.status = 'full';
          }
        }
      }
    }

    probePeer?.destroy();
    this.peer = null;
    this.callbacks.onError('現在すべてのルームが満員または接続できない状態です。');
  }

  private openClientPeer(): Promise<Peer> {
    return new Promise((resolve, reject) => {
      const p = new Peer(PEER_OPTIONS);
      const timer = window.setTimeout(() => {
        p.destroy();
        reject(new Error('PeerServer への接続がタイムアウトしました。'));
      }, 7000);

      p.on('open', (id) => {
        window.clearTimeout(timer);
        this.peer = p;
        this.localPeerId = id;
        this.setupPeerLifecycle(p);
        resolve(p);
      });
      p.on('error', (err) => {
        window.clearTimeout(timer);
        reject(err);
      });
    });
  }

  private probeHostSlot(
    peer: Peer,
    hostId: string,
  ): Promise<{ status: 'open' | 'full' | 'unavailable'; humanCount?: number; maxPlayers?: number }> {
    return new Promise((resolve) => {
      let settled = false;
      let conn: DataConnection | null = null;
      const done = (
        status: 'open' | 'full' | 'unavailable',
        humanCount?: number,
        maxPlayers?: number,
      ) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        peer.off('error', onPeerError);
        try {
          conn?.close();
        } catch {
          // ignore probe close errors
        }
        resolve({ status, humanCount, maxPlayers });
      };

      const timer = window.setTimeout(() => done('unavailable'), 1800);
      conn = peer.connect(hostId, { reliable: true });

      const onPeerError = (err: { type?: string; message?: string }) => {
        if (err?.type === 'peer-unavailable') {
          if (!err.message || err.message.includes(hostId)) {
            done('unavailable');
          }
        }
      };
      peer.on('error', onPeerError);

      conn.on('open', () => {
        conn?.send({ type: 'probe' } satisfies NetPacket);
      });
      conn.on('data', (raw) => {
        const pkt = raw as NetPacket;
        if (pkt.type === 'probe_reply') {
          if (pkt.humanCount < pkt.maxPlayers) {
            done('open', pkt.humanCount, pkt.maxPlayers);
          } else {
            done('full', pkt.humanCount, pkt.maxPlayers);
          }
        }
      });
      conn.on('error', () => {
        done('unavailable');
      });
      conn.on('close', () => {
        done('unavailable');
      });
    });
  }

  private initPeerAsHost(peerId: string, roomCode: string, mode: RoomMode): Promise<void> {
    return new Promise((resolve, reject) => {
      const p = new Peer(peerId, PEER_OPTIONS);
      const timer = window.setTimeout(() => {
        p.destroy();
        reject(new Error('Host initialization timed out'));
      }, 7000);

      p.on('open', (id) => {
        window.clearTimeout(timer);
        this.peer = p;
        this.localPeerId = id;
        this.localJoinedAt = Date.now();
        this.isHost = true;
        this.roomCode = roomCode;
        this.mode = mode;
        this.inMatch = false;
        this.lobbyStage = 'weapon_select';
        this.config = {
          stageId: 'chuo_courtyard',
          durationSec: 90,
          cpuCount: 0,
          cpuLevel: 'normal',
          mode,
        };

        const hostMember: RosterMember = {
          id,
          name: this.localName,
          team: 'orange',
          weapon: this.localWeapon,
          ready: false,
          isHost: true,
          isCpu: false,
          joinedAt: this.localJoinedAt,
        };
        this.roster = [hostMember, ...buildCpuMembers([hostMember], this.config.cpuCount)];
        this.setupPeerLifecycle(p);
        this.startHostHeartbeat();
        this.emitLobby();
        this.callbacks.onStatus('ホストとして待機中');
        resolve();
      });

      p.on('error', (err) => {
        window.clearTimeout(timer);
        reject(err);
      });
    });
  }

  private setupPeerLifecycle(p: Peer): void {
    p.on('connection', (conn) => {
      this.handleIncomingConnection(conn);
    });
    p.on('error', (err) => {
      if (err?.type === 'peer-unavailable' && !this.hostConn && !this.isHost) {
        this.callbacks.onError('指定されたルームが見つかりませんでした。');
      }
    });
  }

  private attachToHostConnection(
    conn: DataConnection,
    hostId: string,
    roomCode: string,
    mode: RoomMode,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      let welcomed = false;
      const timeout = window.setTimeout(() => {
        if (!welcomed) {
          conn.close();
          reject(new Error('ホストからの応答がありませんでした。'));
        }
      }, 5000);

      conn.on('open', () => {
        this.hostConn = conn;
        this.isHost = false;
        this.roomCode = roomCode;
        this.mode = mode;
        this.localJoinedAt = Date.now();
        this.lastHostSeenAt = Date.now();
        conn.send({
          type: 'hello',
          name: this.localName,
          weapon: this.localWeapon,
          joinedAt: this.localJoinedAt,
          peerId: this.localPeerId,
        } satisfies NetPacket);
      });

      conn.on('data', (raw) => {
        const pkt = raw as NetPacket;
        this.lastHostSeenAt = Date.now();

        if (pkt.type === 'room_full') {
          window.clearTimeout(timeout);
          conn.close();
          reject(new Error('ルームが満員です。'));
          return;
        }

        if (pkt.type === 'welcome') {
          welcomed = true;
          window.clearTimeout(timeout);
          this.roster = pkt.roster;
          this.config = pkt.config;
          if (pkt.teamPalette) {
            this.teamPalette = applyActiveTeamPalette(pkt.teamPalette);
          }
          const selfMember = pkt.roster.find((m) => m.id === this.localPeerId);
          this.lobbyStage = selfMember?.ready ? 'waiting_room' : 'weapon_select';
          this.inMatch = pkt.inMatch;
          this.timeRemaining = pkt.timeRemaining;
          this.chatHistory = pkt.chatHistory;
          this.startClientWatchdog(hostId);
          this.emitLobby();
          this.callbacks.onStatus('接続完了');
          if (pkt.inMatch) {
            const cells =
              pkt.turfRle && pkt.turfLen
                ? decodeTurfRle(pkt.turfRle, pkt.turfLen)
                : pkt.turfCells
                  ? new Uint8Array(pkt.turfCells)
                  : undefined;
            const upperCells =
              pkt.upperTurfRle && pkt.upperTurfLen
                ? decodeTurfRle(pkt.upperTurfRle, pkt.upperTurfLen)
                : pkt.upperTurfCells
                  ? new Uint8Array(pkt.upperTurfCells)
                  : undefined;
            const snap = cells ? { cells, upperCells } : undefined;
            this.callbacks.onMatchStart(pkt.config, pkt.roster, pkt.timeRemaining, snap, this.teamPalette);
          }
          resolve();
          return;
        }

        this.handleClientPacket(pkt, conn.peer);
      });

      conn.on('close', () => {
        if (!welcomed) {
          window.clearTimeout(timeout);
          reject(new Error('接続が閉じられました。'));
          return;
        }
        if (!this.destroyed && !this.isHost) {
          this.attemptHostMigration(hostId);
        }
      });

      conn.on('error', () => {
        if (!welcomed) {
          window.clearTimeout(timeout);
          reject(new Error('通信エラーが発生しました。'));
        }
      });
    });
  }

  private handleIncomingConnection(conn: DataConnection): void {
    conn.on('data', (raw) => {
      const pkt = raw as NetPacket;
      if (pkt.type === 'probe') {
        const humanCount = this.roster.filter((m) => !m.isCpu).length;
        conn.send({
          type: 'probe_reply',
          humanCount,
          maxPlayers: MAX_ROOM_PLAYERS,
          inMatch: this.inMatch,
        } satisfies NetPacket);
        return;
      }

      if (pkt.type === 'hello') {
        if (!this.isHost) return;
        const humans = this.roster.filter((m) => !m.isCpu && m.id !== conn.peer);
        if (humans.length >= MAX_ROOM_PLAYERS) {
          conn.send({ type: 'room_full' } satisfies NetPacket);
          return;
        }
        this.connections.set(conn.peer, conn);
        const team = assignBalancedTeam(humans);
        const newMember: RosterMember = {
          id: conn.peer,
          name: pkt.name.slice(0, 12) || 'ゲスト',
          team,
          weapon: pkt.weapon || 'pen_shooter',
          ready: false,
          isHost: false,
          isCpu: false,
          joinedAt: pkt.joinedAt || Date.now(),
        };
        const updatedHumans = [...humans, newMember];
        const maxCpus = Math.max(0, MAX_ROOM_PLAYERS - updatedHumans.length);
        this.config = {
          ...this.config,
          cpuCount: Math.min(this.config.cpuCount, maxCpus),
        };
        this.roster = [...updatedHumans, ...buildCpuMembers(updatedHumans, this.config.cpuCount)];

        const turfSnap = this.inMatch && this.currentTurfProvider ? this.currentTurfProvider() : undefined;

        conn.send({
          type: 'welcome',
          assignedTeam: team,
          roster: this.roster,
          config: this.config,
          lobbyStage: 'weapon_select',
          inMatch: this.inMatch,
          timeRemaining: this.timeRemaining,
          teamPalette: this.teamPalette,
          turfRle: turfSnap ? encodeTurfRle(turfSnap.cells) : undefined,
          turfLen: turfSnap ? turfSnap.cells.length : undefined,
          upperTurfRle:
            turfSnap?.upperCells && turfSnap.upperCells.length > 0
              ? encodeTurfRle(turfSnap.upperCells)
              : undefined,
          upperTurfLen:
            turfSnap?.upperCells && turfSnap.upperCells.length > 0
              ? turfSnap.upperCells.length
              : undefined,
          chatHistory: this.chatHistory.slice(-20),
        } satisfies NetPacket);

        this.broadcastRoster();
        this.emitLobby();
        this.pushSystemChat(`${newMember.name} が参加しました`);
        return;
      }

      if (pkt.type === 'host_claim') {
        this.hostConn = conn;
        this.isHost = false;
        this.roster = pkt.roster;
        this.lastHostSeenAt = Date.now();
        this.emitLobby();
        return;
      }

      if (this.isHost) {
        this.handleHostRelay(pkt, conn.peer);
      } else {
        this.handleClientPacket(pkt, conn.peer);
      }
    });

    conn.on('close', () => {
      if (this.connections.has(conn.peer)) {
        const leaving = this.roster.find((m) => m.id === conn.peer);
        this.connections.delete(conn.peer);
        if (this.isHost && leaving) {
          const remainingHumans = this.roster.filter((m) => !m.isCpu && m.id !== conn.peer);
          this.roster = [...remainingHumans, ...buildCpuMembers(remainingHumans, this.config.cpuCount)];
          this.broadcastRoster();
          this.emitLobby();
          this.pushSystemChat(`${leaving.name} が退出しました`);
        }
      }
    });
  }

  private handleHostRelay(pkt: NetPacket, fromPeerId: string): void {
    if (pkt.type === 'weapon_change') {
      this.roster = this.roster.map((m) =>
        m.id === fromPeerId ? { ...m, weapon: pkt.weapon } : m,
      );
      this.broadcastRoster();
      this.emitLobby();
      return;
    }

    if (pkt.type === 'ready_change') {
      this.roster = this.roster.map((m) =>
        m.id === fromPeerId ? { ...m, ready: pkt.ready } : m,
      );
      this.broadcastRoster();
      this.emitLobby();
      return;
    }

    if (pkt.type === 'chat') {
      this.chatHistory.push(pkt.message);
      if (this.chatHistory.length > 40) this.chatHistory.shift();
      this.callbacks.onChat(pkt.message);
      this.broadcast(pkt, fromPeerId);
      return;
    }

    if (
      pkt.type === 'player_state' ||
      pkt.type === 'players_batch' ||
      pkt.type === 'shoot_event' ||
      pkt.type === 'shoot_batch' ||
      pkt.type === 'paint_event' ||
      pkt.type === 'paint_batch'
    ) {
      this.callbacks.onPacket(pkt, fromPeerId);
      const isVolatile = pkt.type === 'player_state' || pkt.type === 'players_batch';
      this.broadcast(pkt, fromPeerId, isVolatile);
      return;
    }

    if (
      pkt.type === 'bomb_event' ||
      pkt.type === 'special_event' ||
      pkt.type === 'nice_event' ||
      pkt.type === 'damage_event'
    ) {
      this.callbacks.onPacket(pkt, fromPeerId);
      this.broadcast(pkt, fromPeerId, false);
      return;
    }
  }

  private handleClientPacket(pkt: NetPacket, fromPeerId: string): void {
    if (pkt.type === 'ping') return;
    if (pkt.type === 'roster_update') {
      this.roster = pkt.roster;
      this.config = pkt.config;
      if (pkt.teamPalette) {
        this.teamPalette = applyActiveTeamPalette(pkt.teamPalette);
      }
      this.isHost = pkt.hostId === this.localPeerId;
      const selfMember = pkt.roster.find((m) => m.id === this.localPeerId);
      if (this.isHost) {
        this.lobbyStage = selfMember?.ready ? 'host_setup' : 'weapon_select';
      } else {
        this.lobbyStage = selfMember?.ready ? 'waiting_room' : 'weapon_select';
      }
      this.emitLobby();
      return;
    }
    if (pkt.type === 'match_start') {
      this.config = pkt.config;
      this.roster = pkt.roster;
      if (pkt.teamPalette) {
        this.teamPalette = applyActiveTeamPalette(pkt.teamPalette);
      }
      this.inMatch = true;
      this.timeRemaining = pkt.timeRemaining;
      this.emitLobby();
      this.callbacks.onMatchStart(pkt.config, pkt.roster, pkt.timeRemaining, undefined, this.teamPalette);
      return;
    }
    if (pkt.type === 'chat') {
      this.chatHistory.push(pkt.message);
      if (this.chatHistory.length > 40) this.chatHistory.shift();
      this.callbacks.onChat(pkt.message);
      return;
    }
    if (pkt.type === 'timer_sync') {
      this.timeRemaining = pkt.timeRemaining;
    }
    if (pkt.type === 'match_end') {
      this.inMatch = false;
    }
    this.callbacks.onPacket(pkt, fromPeerId);
  }

  private startHostHeartbeat(): void {
    this.stopTimers();
    this.heartbeatTimer = window.setInterval(() => {
      if (!this.isHost || this.destroyed) return;
      this.broadcast({ type: 'ping', t: Date.now() });
    }, 1500);
  }

  private startClientWatchdog(currentHostId: string): void {
    this.stopTimers();
    this.lastHostSeenAt = Date.now();
    this.heartbeatTimer = window.setInterval(() => {
      if (this.isHost || this.destroyed) return;
      if (Date.now() - this.lastHostSeenAt > 4800) {
        this.attemptHostMigration(currentHostId);
      }
    }, 1200);
  }

  private attemptHostMigration(deadHostId: string): void {
    if (this.isHost || this.destroyed) return;
    this.stopTimers();
    this.hostConn = null;

    const survivingHumans = this.roster.filter((m) => !m.isCpu && m.id !== deadHostId);
    const nextHost = selectNextHost(survivingHumans);
    if (!nextHost) return;

    const updatedHumans = survivingHumans.map((m) => ({
      ...m,
      isHost: m.id === nextHost.id,
    }));
    this.roster = [...updatedHumans, ...buildCpuMembers(updatedHumans, this.config.cpuCount)];

    if (nextHost.id === this.localPeerId) {
      this.isHost = true;
      const selfMember = this.roster.find((m) => m.id === this.localPeerId);
      this.lobbyStage = selfMember?.ready ? 'host_setup' : 'weapon_select';
      this.startHostHeartbeat();
      this.emitLobby();
      this.pushSystemChat('ホストが抜けたため、あなたが新しいホストになりました');

      if (this.peer) {
        for (const member of updatedHumans) {
          if (member.id === this.localPeerId) continue;
          const conn = this.peer.connect(member.id, { reliable: true });
          conn.on('open', () => {
            this.connections.set(member.id, conn);
            conn.send({
              type: 'host_claim',
              newHostId: this.localPeerId,
              roster: this.roster,
            } satisfies NetPacket);
            this.handleIncomingConnection(conn);
          });
        }
      }
    } else {
      this.emitLobby();
      this.callbacks.onStatus(`ホスト移行中 (${nextHost.name})...`);
      window.setTimeout(() => {
        if (!this.hostConn && !this.isHost && !this.destroyed && this.peer) {
          const fallbackConn = this.peer.connect(nextHost.id, { reliable: true });
          fallbackConn.on('open', () => {
            this.hostConn = fallbackConn;
            this.lastHostSeenAt = Date.now();
            this.startClientWatchdog(nextHost.id);
            fallbackConn.on('data', (raw) => this.handleClientPacket(raw as NetPacket, nextHost.id));
          });
        }
      }, 1000);
    }
  }

  updateConfig(partial: Partial<MatchConfig>): void {
    if (!this.isHost && this.mode !== 'solo') return;
    const humans = this.roster.filter((m) => !m.isCpu);
    const maxCpus = Math.max(0, MAX_ROOM_PLAYERS - humans.length);
    const nextCpuCount =
      partial.cpuCount !== undefined
        ? Math.max(0, Math.min(maxCpus, partial.cpuCount))
        : Math.min(this.config.cpuCount, maxCpus);
    this.config = {
      ...this.config,
      ...partial,
      cpuCount: nextCpuCount,
      cpuLevel: partial.cpuLevel ?? this.config.cpuLevel ?? 'normal',
    };
    this.roster = [...humans, ...buildCpuMembers(humans, this.config.cpuCount)];
    if (this.mode !== 'solo') {
      this.broadcastRoster();
    }
    this.emitLobby();
  }

  startOnlineMatch(): void {
    if (!this.isHost && this.mode !== 'solo') return;
    this.roster = randomizeTeamsForMatch(this.roster, this.config.cpuCount);
    this.teamPalette = applyActiveTeamPalette(pickRandomTeamPalette(this.teamPalette.id));
    this.inMatch = true;
    this.timeRemaining = this.config.durationSec;
    const pkt: NetPacket = {
      type: 'match_start',
      config: this.config,
      roster: this.roster,
      timeRemaining: this.timeRemaining,
      teamPalette: this.teamPalette,
    };
    if (this.mode !== 'solo') {
      this.broadcast(pkt);
    }
    this.emitLobby();
    this.callbacks.onMatchStart(this.config, this.roster, this.timeRemaining, undefined, this.teamPalette);
  }

  sendPacket(pkt: NetPacket, volatile = false): void {
    if (this.mode === 'solo') return;
    if (this.isHost) {
      this.broadcast(pkt, undefined, volatile);
    } else if (this.hostConn && this.hostConn.open && this.canSendOnConn(this.hostConn, volatile)) {
      this.hostConn.send(pkt);
    }
  }

  sendChat(text: string): void {
    const clean = text.trim().slice(0, 120);
    if (!clean) return;
    const selfMember = this.roster.find((m) => m.id === this.localPeerId);
    const msg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      senderId: this.localPeerId || 'local',
      senderName: selfMember?.name ?? this.localName,
      team: selfMember?.team ?? 'orange',
      text: clean,
      timestamp: Date.now(),
    };
    this.chatHistory.push(msg);
    if (this.chatHistory.length > 40) this.chatHistory.shift();
    this.callbacks.onChat(msg);
    this.sendPacket({ type: 'chat', message: msg });
  }

  private pushSystemChat(text: string): void {
    const msg: ChatMessage = {
      id: `sys-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      senderId: 'system',
      senderName: 'SYSTEM',
      team: 'system',
      text,
      timestamp: Date.now(),
    };
    this.chatHistory.push(msg);
    this.callbacks.onChat(msg);
    if (this.isHost) {
      this.broadcast({ type: 'chat', message: msg });
    }
  }

  private broadcastRoster(): void {
    this.broadcast({
      type: 'roster_update',
      roster: this.roster,
      config: this.config,
      hostId: this.localPeerId,
      lobbyStage: this.lobbyStage,
      teamPalette: this.teamPalette,
    });
  }

  private canSendOnConn(conn: DataConnection, volatile: boolean): boolean {
    if (!conn.open) return false;
    if (!volatile) return true;
    const connMeta = conn as unknown as { dataChannel?: RTCDataChannel; bufferSize?: number };
    const buffered = connMeta.dataChannel?.bufferedAmount ?? connMeta.bufferSize ?? 0;
    return buffered < 32768;
  }

  private broadcast(pkt: NetPacket, excludePeerId?: string, volatile = false): void {
    for (const [id, conn] of this.connections.entries()) {
      if (id === excludePeerId) continue;
      if (this.canSendOnConn(conn, volatile)) {
        conn.send(pkt);
      }
    }
  }

  private emitLobby(): void {
    this.callbacks.onLobbyState({
      connected: this.mode === 'solo' || Boolean(this.peer),
      isHost: this.isHost,
      roomCode: this.roomCode,
      mode: this.mode,
      localPeerId: this.localPeerId,
      roster: this.roster,
      config: this.config,
      lobbyStage: this.lobbyStage,
      inMatch: this.inMatch,
      teamPalette: this.teamPalette,
    });
  }

  private stopTimers(): void {
    if (this.heartbeatTimer !== null) {
      window.clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  disconnect(): void {
    this.destroyed = true;
    this.stopTimers();
    for (const conn of this.connections.values()) {
      conn.close();
    }
    this.connections.clear();
    if (this.hostConn) {
      this.hostConn.close();
      this.hostConn = null;
    }
    if (this.peer) {
      this.peer.destroy();
      this.peer = null;
    }
    this.inMatch = false;
    this.lobbyStage = 'weapon_select';
    this.isHost = false;
    this.roster = [];
  }
}
