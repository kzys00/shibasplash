import { useCallback, useEffect, useRef, useState } from 'react';
import { ControlsModal } from './components/ControlsModal';
import { GameHud } from './components/GameHud';
import { HostSetupScreen } from './components/HostSetupScreen';
import { LobbyModal } from './components/LobbyModal';
import { PauseModal, ResultModal } from './components/PauseAndResultModal';
import { ReplayOverlay } from './components/ReplayOverlay';
import { TitleScreen } from './components/TitleScreen';
import { WaitingRoomOverlay } from './components/WaitingRoomOverlay';
import { WeaponSelectScreen } from './components/WeaponSelectScreen';
import { soundEngine } from './game/audio';
import { PeerNetworkManager } from './game/network';
import {
  DEFAULT_TEAM_PALETTE,
  loadControlSettings,
  saveControlSettings,
} from './game/rules';
import { SceneController } from './game/SceneController';
import type {
  ChatMessage,
  ControlSettings,
  CpuLevel,
  GamePhase,
  HudSnapshot,
  LobbyStage,
  MatchConfig,
  ReplayData,
  ReplayPlaybackSnapshot,
  RosterMember,
  RoomMode,
  StageId,
  TeamPalette,
  WeaponId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  stageId: 'chuo_courtyard',
  stageName: '中央棟・美術室＆中庭',
  countdownTimer: 0,
  timeRemaining: 90,
  orangePct: 0,
  cyanPct: 0,
  localName: 'プレイヤー',
  localHp: 100,
  localMaxHp: 100,
  localInk: 100,
  localMaxInk: 100,
  localSpecial: 0,
  localSpecialActive: false,
  localWeapon: 'pen_shooter',
  localSubmerging: false,
  localOnOwnInk: false,
  localOnEnemyInk: false,
  localAlive: true,
  localRespawnTimer: 0,
  localTeam: 'orange',
  teamPalette: DEFAULT_TEAM_PALETTE,
  localSplats: 0,
  localPaintedCells: 0,
  waitingInPracticeZone: false,
  pointerLocked: false,
  winner: null,
  killFeed: [],
  scoreboard: [],
};

export default function App() {
  const mountRef = useRef<HTMLDivElement>(null);
  const controllerRef = useRef<SceneController | null>(null);
  const networkRef = useRef<PeerNetworkManager | null>(null);
  const skipNextCountdownRef = useRef(false);
  const phaseRef = useRef<GamePhase>('title');

  const [playerName, setPlayerName] = useState('プレイヤー');
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('pen_shooter');
  const [phase, setPhase] = useState<GamePhase>('title');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [muted, setMuted] = useState(false);
  const [controls, setControls] = useState<ControlSettings>(() => loadControlSettings());
  const [controlsModalOpen, setControlsModalOpen] = useState(false);

  const [connectModalOpen, setConnectModalOpen] = useState(false);
  const [lobbyState, setLobbyState] = useState<{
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
  }>({
    connected: false,
    isHost: false,
    roomCode: '',
    mode: 'private',
    localPeerId: '',
    roster: [],
    config: {
      stageId: 'chuo_courtyard',
      durationSec: 90,
      cpuCount: 0,
      cpuLevel: 'normal',
      mode: 'private',
    },
    lobbyStage: 'weapon_select',
    inMatch: false,
    teamPalette: DEFAULT_TEAM_PALETTE,
  });
  const [statusText, setStatusText] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [replayData, setReplayData] = useState<ReplayData | null>(null);
  const [replaySnapshot, setReplaySnapshot] = useState<ReplayPlaybackSnapshot>({
    playing: false,
    currentTime: 0,
    duration: 0,
    speed: 1,
    cameraMode: 'follow',
    targetPlayerId: '',
    timeRemaining: 0,
    orangePct: 0,
    cyanPct: 0,
    bgmEnabled: true,
  });

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const net = new PeerNetworkManager({
      onStatus: (text) => setStatusText(text),
      onLobbyState: (info) => {
        setLobbyState(info);
        if (info.connected && !info.inMatch) {
          setConnectModalOpen(false);
          const selfMember = info.roster.find((m) => m.id === info.localPeerId);
          const team = selfMember?.team ?? 'orange';
          const selfReady = Boolean(selfMember?.ready);
          const isHostOrSolo = info.isHost || info.mode === 'solo';

          if (!selfReady) {
            if (phaseRef.current !== 'weapon_select') {
              controllerRef.current?.enterWeaponSelect(net.localWeapon, team);
            } else {
              controllerRef.current?.updateShowcaseWeapon(net.localWeapon, team);
            }
          } else if (isHostOrSolo) {
            if (phaseRef.current !== 'host_setup') {
              controllerRef.current?.enterHostSetup(info.config.stageId);
            } else {
              controllerRef.current?.loadStage(info.config.stageId);
            }
          } else {
            if (phaseRef.current !== 'waiting_room') {
              controllerRef.current?.enterWaitingRoom(info.localPeerId, info.roster);
            } else {
              controllerRef.current?.syncRosterDuringMatch(info.roster);
            }
          }
        }
        if (info.inMatch) {
          controllerRef.current?.syncRosterDuringMatch(info.roster);
        }
      },
      onPacket: (pkt) => {
        controllerRef.current?.handleRemotePacket(pkt);
      },
      onChat: (msg) => {
        setChatMessages((prev) => [...prev.slice(-39), msg]);
      },
      onMatchStart: (cfg, roster, timeRem, turfSnap, palette) => {
        setConnectModalOpen(false);
        setChatMessages(net.chatHistory.slice(-20));
        const skipCd = skipNextCountdownRef.current;
        skipNextCountdownRef.current = false;
        controllerRef.current?.startMatch(
          net.localPeerId,
          cfg.stageId,
          roster,
          cfg.durationSec,
          timeRem,
          turfSnap,
          skipCd,
          palette,
          cfg.cpuLevel ?? 'normal',
        );
      },
      onError: (msg) => {
        setErrorText(msg);
      },
    });
    networkRef.current = net;

    const ctrl = new SceneController(
      mount,
      net,
      (snapshot) => setHud(snapshot),
      (nextPhase) => {
        phaseRef.current = nextPhase;
        setPhase(nextPhase);
      },
      (msg) => setAiError(msg),
      (data) => setReplayData(data),
      (snap) => setReplaySnapshot(snap),
    );
    ctrl.setControlSettings(loadControlSettings());
    controllerRef.current = ctrl;

    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const st = (params.get('stage') as StageId) || 'chuo_courtyard';
      const wp = (params.get('weapon') as WeaponId) || 'pen_shooter';
      const cpusParam = params.get('cpus');
      const cpuCnt = cpusParam !== null ? Math.max(0, Math.min(7, Number(cpusParam) || 0)) : 3;
      const durParam = params.get('duration');
      const durSec = durParam !== null ? Math.max(3, Math.min(300, Number(durParam) || 90)) : 90;
      const lvlParam = params.get('cpuLevel') as CpuLevel | null;
      const cpuLvl: CpuLevel =
        lvlParam === 'easy' || lvlParam === 'normal' || lvlParam === 'hard' ? lvlParam : 'normal';
      skipNextCountdownRef.current = true;
      net.startSolo('プレイヤー', st, wp, durSec, cpuCnt, cpuLvl);
    }

    return () => {
      ctrl.dispose();
      net.disconnect();
      controllerRef.current = null;
      networkRef.current = null;
    };
  }, []);

  const handleUpdateControls = useCallback((next: ControlSettings) => {
    setControls(next);
    saveControlSettings(next);
    controllerRef.current?.setControlSettings(next);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      soundEngine.setMuted(next);
      return next;
    });
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement instanceof HTMLInputElement) return;
      if (e.code === 'KeyM') {
        toggleMute();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleMute]);

  const handleSoloPractice = useCallback(() => {
    setErrorText(null);
    setStatusText('');
    setChatMessages([]);
    setConnectModalOpen(false);
    networkRef.current?.enterSoloLobby(playerName, selectedWeapon);
  }, [playerName, selectedWeapon]);

  const handleQuickPlay = useCallback(() => {
    setErrorText(null);
    setStatusText('クイックプレイに接続中...');
    setChatMessages([]);
    setLobbyState((prev) => ({ ...prev, connected: false, mode: 'quickplay' }));
    setConnectModalOpen(true);
    networkRef.current?.joinQuickPlay(playerName, selectedWeapon);
  }, [playerName, selectedWeapon]);

  const handleOpenRoomModal = useCallback(() => {
    setErrorText(null);
    setStatusText('');
    setChatMessages([]);
    setLobbyState((prev) => ({ ...prev, connected: false, mode: 'private' }));
    setConnectModalOpen(true);
  }, []);

  const handleSelectWeapon = useCallback(
    (weapon: WeaponId) => {
      setSelectedWeapon(weapon);
      networkRef.current?.setLocalWeapon(weapon);
      const selfMember = lobbyState.roster.find((m) => m.id === lobbyState.localPeerId);
      controllerRef.current?.updateShowcaseWeapon(weapon, selfMember?.team ?? 'orange');
    },
    [lobbyState.roster, lobbyState.localPeerId],
  );

  const handleToggleReady = useCallback(() => {
    const selfMember = lobbyState.roster.find((m) => m.id === lobbyState.localPeerId);
    const nextReady = !selfMember?.ready;
    networkRef.current?.setLocalReady(nextReady);
  }, [lobbyState.roster, lobbyState.localPeerId]);

  const handleUpdateConfig = useCallback((partial: Partial<MatchConfig>) => {
    networkRef.current?.updateConfig(partial);
  }, []);

  const handleStartMatch = useCallback(() => {
    networkRef.current?.startOnlineMatch();
  }, []);

  const handleBackToTitle = useCallback(() => {
    networkRef.current?.disconnect();
    setConnectModalOpen(false);
    setChatMessages([]);
    controllerRef.current?.enterTitle();
  }, []);

  const handlePlayAgain = useCallback(() => {
    const net = networkRef.current;
    if (!net) return;
    if (net.mode === 'solo' || net.isHost) {
      net.startOnlineMatch();
    }
  }, []);

  const localTeam =
    lobbyState.roster.find((m) => m.id === lobbyState.localPeerId)?.team ?? 'orange';

  return (
    <main data-state={phase} className="relative h-screen w-screen overflow-hidden">
      <div
        ref={mountRef}
        data-testid="game-canvas-container"
        className="fixed inset-0 h-full w-full"
      />

      {phase === 'title' && !connectModalOpen && (
        <TitleScreen
          playerName={playerName}
          muted={muted}
          onToggleMute={toggleMute}
          onChangeName={setPlayerName}
          onQuickPlay={handleQuickPlay}
          onOpenRoomModal={handleOpenRoomModal}
          onSoloPractice={handleSoloPractice}
          onOpenControls={() => setControlsModalOpen(true)}
        />
      )}

      {connectModalOpen && (
        <LobbyModal
          mode={lobbyState.mode}
          statusText={statusText}
          errorText={errorText}
          onCreatePrivate={() => {
            setErrorText(null);
            networkRef.current?.createPrivateRoom(playerName, selectedWeapon);
          }}
          onJoinPrivate={(code) => {
            setErrorText(null);
            networkRef.current?.joinPrivateRoom(code, playerName, selectedWeapon);
          }}
          onClose={() => {
            networkRef.current?.disconnect();
            setConnectModalOpen(false);
          }}
        />
      )}

      {phase === 'weapon_select' && (
        <WeaponSelectScreen
          mode={lobbyState.mode}
          roomCode={lobbyState.roomCode}
          localPeerId={lobbyState.localPeerId}
          localWeapon={selectedWeapon}
          localTeam={localTeam}
          teamPalette={lobbyState.teamPalette}
          roster={lobbyState.roster}
          statusText={statusText}
          controls={controls}
          muted={muted}
          onToggleMute={toggleMute}
          onSelectWeapon={handleSelectWeapon}
          onToggleReady={handleToggleReady}
          onOpenControls={() => setControlsModalOpen(true)}
          onBack={handleBackToTitle}
        />
      )}

      {phase === 'host_setup' && (
        <HostSetupScreen
          mode={lobbyState.mode}
          roomCode={lobbyState.roomCode}
          config={lobbyState.config}
          roster={lobbyState.roster}
          teamPalette={lobbyState.teamPalette}
          chatMessages={chatMessages}
          muted={muted}
          onToggleMute={toggleMute}
          onUpdateConfig={handleUpdateConfig}
          onStartMatch={handleStartMatch}
          onBackToWeaponSelect={() => networkRef.current?.setLocalReady(false)}
          onBackToTitle={handleBackToTitle}
          onSendChat={(text) => networkRef.current?.sendChat(text)}
        />
      )}

      {phase === 'waiting_room' && (
        <WaitingRoomOverlay
          hud={hud}
          mode={lobbyState.mode}
          roomCode={lobbyState.roomCode}
          config={lobbyState.config}
          controls={controls}
          chatMessages={chatMessages}
          muted={muted}
          onToggleMute={toggleMute}
          onBackToWeaponSelect={() => networkRef.current?.setLocalReady(false)}
          onBackToTitle={handleBackToTitle}
          onSendChat={(text) => networkRef.current?.sendChat(text)}
          onJoystick={(x, y) => controllerRef.current?.setVirtualJoystick(x, y)}
          onTouchShoot={(held) => controllerRef.current?.setTouchShoot(held)}
          onTouchSubmerge={(held) => controllerRef.current?.setTouchSubmerge(held)}
          onTriggerJump={() => controllerRef.current?.triggerJump()}
          onTriggerBomb={() => controllerRef.current?.triggerBomb()}
        />
      )}

      {(phase === 'playing' || phase === 'paused') && (
        <GameHud
          hud={hud}
          controls={controls}
          aiError={aiError}
          onDismissAiError={() => setAiError(null)}
          chatMessages={chatMessages}
          muted={muted}
          onToggleMute={toggleMute}
          onPause={() => controllerRef.current?.setPhase('paused')}
          onSendChat={(text) => networkRef.current?.sendChat(text)}
          onJoystick={(x, y) => controllerRef.current?.setVirtualJoystick(x, y)}
          onTouchShoot={(held) => controllerRef.current?.setTouchShoot(held)}
          onTouchSubmerge={(held) => controllerRef.current?.setTouchSubmerge(held)}
          onTriggerJump={() => controllerRef.current?.triggerJump()}
          onTriggerBomb={() => controllerRef.current?.triggerBomb()}
          onTriggerSpecial={() => controllerRef.current?.triggerSpecial()}
          onTriggerNice={() => controllerRef.current?.triggerNice()}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          onResume={() => {
            controllerRef.current?.setPhase('playing');
            controllerRef.current?.requestPointerLock();
          }}
          onRestart={handlePlayAgain}
          onOpenControls={() => setControlsModalOpen(true)}
          onTitle={handleBackToTitle}
        />
      )}

      {phase === 'gameover' && (
        <ResultModal
          hud={hud}
          isHost={lobbyState.isHost || lobbyState.mode === 'solo'}
          hasReplay={Boolean(replayData)}
          onOpenReplay={() => {
            if (replayData) {
              controllerRef.current?.enterReplay(replayData);
            }
          }}
          onPlayAgain={handlePlayAgain}
          onTitle={handleBackToTitle}
        />
      )}

      {phase === 'replay' && replayData && (
        <ReplayOverlay
          data={replayData}
          snapshot={replaySnapshot}
          controller={controllerRef.current}
          muted={muted}
          onToggleMute={toggleMute}
          onExit={() => controllerRef.current?.exitReplay()}
        />
      )}

      {controlsModalOpen && (
        <ControlsModal
          settings={controls}
          onChange={handleUpdateControls}
          onClose={() => setControlsModalOpen(false)}
        />
      )}
    </main>
  );
}
