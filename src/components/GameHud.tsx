import { useEffect, useRef, useState } from 'react';
import { Bomb, Flame, MessageSquare, Pause, Send, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { BOMB_INK_COST, formatInputBindingLabel } from '../game/rules';
import type { ChatMessage, ControlSettings, HudSnapshot } from '../game/types';
import { getWeaponSpec } from '../game/weapons';

interface GameHudProps {
  hud: HudSnapshot;
  controls: ControlSettings;
  aiError?: string | null;
  onDismissAiError?: () => void;
  chatMessages: ChatMessage[];
  muted: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onSendChat: (text: string) => void;
  onJoystick: (x: number, y: number) => void;
  onTouchShoot: (held: boolean) => void;
  onTouchSubmerge: (held: boolean) => void;
  onTriggerJump: () => void;
  onTriggerBomb: () => void;
  onTriggerSpecial: () => void;
  onTriggerNice: () => void;
}

export function GameHud({
  hud,
  controls,
  aiError,
  onDismissAiError,
  chatMessages,
  muted,
  onToggleMute,
  onPause,
  onSendChat,
  onJoystick,
  onTouchShoot,
  onTouchSubmerge,
  onTriggerJump,
  onTriggerBomb,
  onTriggerSpecial,
  onTriggerNice,
}: GameHudProps) {
  const [chatText, setChatText] = useState('');
  const [chatOpenMobile, setChatOpenMobile] = useState(false);
  const [isTouchViewport, setIsTouchViewport] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyTouchId = useRef<number | null>(null);

  useEffect(() => {
    const check = () => {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
      setIsTouchViewport(hasTouch || window.innerWidth < 900);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatMessages]);

  const mins = Math.floor(Math.max(0, hud.timeRemaining) / 60);
  const secs = Math.floor(Math.max(0, hud.timeRemaining) % 60);
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const totalTeam = Math.max(0.1, hud.orangePct + hud.cyanPct);
  const orangeRatio = (hud.orangePct / totalTeam) * 100;
  const palette = hud.teamPalette;
  const myTeamStyle = palette[hud.localTeam];
  const weaponSpec = getWeaponSpec(hud.localWeapon);
  const bombReady = hud.localInk >= BOMB_INK_COST && hud.localAlive;
  const specialReady = hud.localSpecial >= 100 && !hud.localSpecialActive && hud.localAlive;

  const handleJoyMove = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.42;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystick(dx / maxR, dy / maxR);
  };

  const resetJoy = () => {
    joyTouchId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onJoystick(0, 0);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Top Perimeter Bar */}
      <div className="absolute top-2.5 left-2.5 right-2.5 flex flex-col gap-1.5">
        <div className="flex items-start justify-between gap-2">
          {/* Left: Compact HP + Equipped Stationery Weapon */}
          <div
            className="rounded-xl border-3 border-[#102033] px-2.5 sm:px-3.5 py-1.5 shadow-[0_4px_0_#102033] shrink-0"
            style={{ backgroundColor: 'rgba(16, 32, 51, 0.88)' }}
          >
            <div className="flex items-center gap-1.5 mb-1">
              <span
                className="inline-block w-3 h-3 rounded-sm border border-white shrink-0"
                style={{ backgroundColor: myTeamStyle.hex }}
              />
              <span className="text-[11px] sm:text-xs font-black text-white tracking-wide whitespace-nowrap">
                HP <span className="tabular-nums text-xs sm:text-sm">{hud.localHp}</span>
              </span>
              <span className="hidden sm:inline text-[10px] font-bold text-[#ffd166] pl-1">
                {weaponSpec.name}
              </span>
            </div>
            <div className="h-2 w-20 sm:w-32 overflow-hidden rounded-full bg-slate-700 border border-[#102033]">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${Math.max(0, (hud.localHp / hud.localMaxHp) * 100)}%`,
                  backgroundColor: hud.localHp > 35 ? '#38d399' : '#f43f5e',
                }}
              />
            </div>
            {hud.localOnEnemyInk && (
              <div className="mt-0.5 text-[10px] font-black text-[#ff7b7b]">敵インク注意</div>
            )}
          </div>

          {/* Center: Timer */}
          <div
            className="rounded-xl border-3 border-[#102033] px-3.5 sm:px-5 py-0.5 sm:py-1 text-center text-xl sm:text-3xl font-black text-white tabular-nums shadow-[0_4px_0_#102033] shrink-0"
            style={{ backgroundColor: hud.timeRemaining <= 15 ? '#e63946' : '#102033' }}
            data-testid="hud-timer"
          >
            {timeStr}
          </div>

          {/* Right: Utility Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto shrink-0">
            {isTouchViewport && (
              <button
                type="button"
                aria-label="チャット切替"
                tabIndex={-1}
                onClick={(e) => {
                  e.currentTarget.blur();
                  setChatOpenMobile((v) => !v);
                }}
                className="flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center rounded-xl border-3 border-[#102033] bg-white text-[#102033] shadow-[0_3px_0_#102033]"
              >
                <MessageSquare className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            )}
            <button
              type="button"
              aria-label={muted ? 'ミュート解除' : 'ミュート'}
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onToggleMute();
              }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center rounded-xl border-3 border-[#102033] bg-white text-[#102033] shadow-[0_3px_0_#102033] hover:bg-slate-100"
            >
              {muted ? <VolumeX className="w-4 h-4 sm:w-5 sm:h-5" /> : <Volume2 className="w-4 h-4 sm:w-5 sm:h-5" />}
            </button>
            <button
              type="button"
              aria-label="ポーズ"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onPause();
              }}
              className="flex h-9 w-9 sm:h-10 sm:w-10 cursor-pointer items-center justify-center rounded-xl border-3 border-[#102033] bg-[#ffb703] text-[#102033] shadow-[0_3px_0_#102033] hover:bg-[#ffc733]"
            >
              <Pause className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>

        {/* Turf % Bar + Stage Badge */}
        <div className="mx-auto w-[min(450px,92vw)] rounded-xl border-3 border-[#102033] bg-[#102033] p-1 shadow-[0_4px_0_#102033]">
          <div className="flex items-center justify-between px-2 pb-0.5 text-[11px] sm:text-xs font-black text-white tabular-nums">
            <span style={{ color: palette.orange.lightHex }} data-testid="orange-pct">
              {palette.orange.shortLabel} {hud.orangePct.toFixed(1)}%
            </span>
            <span className="hidden sm:inline text-[10px] font-bold text-white/75 truncate max-w-[170px]">
              {hud.stageName}
            </span>
            <span style={{ color: palette.cyan.lightHex }} data-testid="cyan-pct">
              {hud.cyanPct.toFixed(1)}% {palette.cyan.shortLabel}
            </span>
          </div>
          <div className="flex h-3 w-full overflow-hidden rounded-lg bg-[#24344d]">
            <div
              className="h-full transition-all duration-150"
              style={{ width: `${orangeRatio}%`, backgroundColor: palette.orange.hex }}
            />
            <div
              className="h-full transition-all duration-150"
              style={{ width: `${100 - orangeRatio}%`, backgroundColor: palette.cyan.hex }}
            />
          </div>
        </div>

        {aiError && (
          <div
            role="alert"
            className="mx-auto flex items-center gap-2 rounded-xl border-2 border-[#102033] bg-[#ffe4e6] px-3 py-1 text-xs font-black text-[#9f1239] shadow-[0_3px_0_#102033] pointer-events-auto"
          >
            <span>Gemini CPUエラー: {aiError}</span>
            {onDismissAiError && (
              <button
                type="button"
                onClick={onDismissAiError}
                className="cursor-pointer rounded bg-[#9f1239] px-1.5 py-0.5 text-[10px] text-white"
              >
                閉じる
              </button>
            )}
          </div>
        )}
      </div>

      {/* Left-side Compact Sub/Special/Nice Actions + Kill Feed (below top card) */}
      <div className="absolute top-28 sm:top-24 left-2.5 flex flex-col items-start gap-1.5 max-w-[230px]">
        <div className="flex flex-wrap gap-1.5 pointer-events-auto">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerBomb();
            }}
            className={`hidden sm:flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#102033] px-2 py-1 text-[11px] font-black shadow-[0_2px_0_#102033] ${
              bombReady ? 'bg-white text-[#102033]' : 'bg-slate-700/80 text-white/60'
            }`}
          >
            <Bomb className="w-3.5 h-3.5 text-[#ff5a1f]" />
            <span>[{formatInputBindingLabel(controls.bomb)}] ボム</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerSpecial();
            }}
            className="flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#102033] px-2 py-1 text-[11px] font-black shadow-[0_2px_0_#102033]"
            style={{
              backgroundColor: hud.localSpecialActive
                ? '#ff5a1f'
                : specialReady
                  ? '#ffb703'
                  : 'rgba(16, 32, 51, 0.86)',
              color: specialReady ? '#102033' : '#ffffff',
            }}
          >
            <Flame className="w-3.5 h-3.5" />
            <span className="tabular-nums">
              {hud.localSpecialActive
                ? 'SP発動中!'
                : `[${formatInputBindingLabel(controls.special)}] SP ${hud.localSpecial}%`}
            </span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onTriggerNice();
            }}
            className="flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#102033] bg-[#00b4d8] px-2 py-1 text-[11px] font-black text-white shadow-[0_2px_0_#102033] hover:bg-[#19c4e6]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>[{formatInputBindingLabel(controls.nice)}] ナイス!</span>
          </button>
        </div>

        {/* Kill Feed */}
        {hud.killFeed.length > 0 && (
          <div className="space-y-1">
            {hud.killFeed.map((item) => (
              <div
                key={item.id}
                className="rounded-lg border-2 border-[#102033] px-2 py-0.5 text-[11px] font-black text-white shadow-sm"
                style={{ backgroundColor: 'rgba(16, 32, 51, 0.85)' }}
              >
                <span style={{ color: palette[item.attackerTeam].lightHex }}>
                  {item.attackerName}
                </span>
                <span className="mx-1 text-white/75">→</span>
                <span style={{ color: palette[item.victimTeam].lightHex }}>
                  {item.victimName}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Center Crosshair + Near-Character Ink Tank Gauge */}
      {hud.countdownTimer <= 0 && (
        <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
          <svg viewBox="0 0 36 36" className="w-9 h-9">
            <circle cx="18" cy="18" r="10" fill="none" stroke="#102033" strokeWidth="4" opacity="0.65" />
            <circle
              cx="18"
              cy="18"
              r="10"
              fill="none"
              stroke={myTeamStyle.hex}
              strokeWidth="2"
            />
            <circle cx="18" cy="18" r="2.2" fill="#ffffff" stroke="#102033" strokeWidth="1.2" />
          </svg>

          <div
            className="absolute -left-14 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1 rounded-xl border-2 border-[#102033] px-1.5 py-1.5"
            style={{ backgroundColor: 'rgba(16, 32, 51, 0.84)' }}
            data-testid="ink-gauge"
          >
            <div className="relative h-20 w-3.5 overflow-hidden rounded-full bg-slate-800 border border-white/30">
              <div
                className="absolute bottom-0 left-0 right-0 transition-all duration-75"
                style={{
                  height: `${Math.max(0, Math.min(100, hud.localInk))}%`,
                  backgroundColor: myTeamStyle.hex,
                }}
              />
            </div>
            <span className="text-[10px] font-black text-white tabular-nums">{hud.localInk}%</span>
          </div>
        </div>
      )}

      {/* Pre-match Intro: Team Color & Name Banner -> 3, 2, 1, GO!! */}
      {hud.countdownTimer > 0 && (
        <div
          className="fixed left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 pointer-events-none text-center"
          data-testid="match-intro-overlay"
        >
          {hud.countdownTimer > 2.2 ? (
            <div
              className="rounded-2xl border-4 border-[#102033] px-7 sm:px-10 py-5 shadow-[0_10px_0_#102033]"
              style={{
                backgroundColor: myTeamStyle.hex,
              }}
            >
              <div className="inline-block rounded-lg border-2 border-[#102033] bg-white px-3 py-0.5 text-xs font-black text-[#102033] mb-2">
                {hud.stageName}
              </div>
              <div className="font-pop-display text-2xl sm:text-4xl font-black text-white stroke-text-dark">
                あなたは {myTeamStyle.label}！
              </div>
              <div className="mt-2 flex items-center justify-center gap-2 text-sm sm:text-base font-black text-[#ffe066]">
                <span>{hud.localName}</span>
                <span>·</span>
                <span>{weaponSpec.name}</span>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border-4 border-[#102033] bg-[#ffb703] px-10 py-4 shadow-[0_10px_0_#102033]">
              <div className="font-pop-display text-5xl sm:text-7xl font-black text-[#102033] tracking-wider">
                {hud.countdownTimer > 1.6
                  ? '3'
                  : hud.countdownTimer > 1.0
                    ? '2'
                    : hud.countdownTimer > 0.4
                      ? '1'
                      : 'GO!!'}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Desktop Pointer Lock Status Hint (bottom-left safe spot) */}
      {!isTouchViewport && hud.countdownTimer <= 0 && (
        <div
          className="absolute bottom-3 left-3 rounded-lg border-2 border-[#102033] px-2.5 py-1 text-[10px] font-extrabold text-white"
          style={{ backgroundColor: 'rgba(16, 32, 51, 0.8)' }}
          data-testid="pointer-lock-hint"
        >
          {hud.pointerLocked
            ? 'マウス視点ロック中 · Esc / Tab でカーソル解除'
            : '画面クリックで視点ロック（マウスルック）'}
        </div>
      )}

      {/* Respawn Banner */}
      {!hud.localAlive && (
        <div className="fixed left-1/2 top-1/3 -translate-x-1/2 rounded-2xl border-4 border-[#102033] bg-[#102033] px-6 py-3 text-center shadow-[0_6px_0_#000]">
          <div className="text-lg font-black text-white">やられた！リスポーン中...</div>
          <div className="text-2xl font-black text-[#ffb703] tabular-nums">
            {hud.localRespawnTimer.toFixed(1)}s
          </div>
        </div>
      )}

      {/* Right-Side Compact Always-Visible Chat Panel */}
      {(!isTouchViewport || chatOpenMobile) && (
        <aside
          aria-label="プレイヤーチャット"
          className="absolute right-3 bottom-3 sm:bottom-4 w-64 h-56 flex flex-col rounded-2xl border-3 border-[#102033] shadow-[0_6px_0_#102033] pointer-events-auto overflow-hidden"
          style={{ backgroundColor: 'rgba(255, 253, 247, 0.92)' }}
        >
          <div className="flex items-center justify-between border-b-2 border-[#102033]/15 bg-[#102033] px-3 py-1.5 text-xs font-black text-white">
            <span>キャンパスチャット</span>
            <span className="text-[10px] text-[#56d8f5]">P2P LIVE</span>
          </div>

          <div
            ref={chatScrollRef}
            className="flex-1 overflow-y-auto p-2.5 space-y-1.5 text-xs"
            data-testid="chat-list"
          >
            {chatMessages.length === 0 ? (
              <p className="text-[#102033]/55 font-bold text-center py-4">
                メッセージを送ってみよう！
              </p>
            ) : (
              chatMessages.map((msg) => (
                <div key={msg.id} className="leading-snug break-words">
                  {msg.team === 'system' ? (
                    <span className="font-bold text-slate-500">[{msg.text}]</span>
                  ) : (
                    <>
                      <span
                        className="font-black mr-1"
                        style={{ color: palette[msg.team === 'orange' ? 'orange' : 'cyan'].dark }}
                      >
                        {msg.senderName}:
                      </span>
                      <span className="font-bold text-[#102033]">{msg.text}</span>
                    </>
                  )}
                </div>
              ))
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!chatText.trim()) return;
              onSendChat(chatText);
              setChatText('');
            }}
            className="flex border-t-2 border-[#102033]/15 bg-white p-1.5 gap-1"
          >
            <input
              type="text"
              aria-label="チャットメッセージ"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              placeholder="チャットを入力..."
              maxLength={120}
              className="min-w-0 flex-1 rounded-lg border-2 border-[#102033]/30 px-2 py-1 text-xs font-bold text-[#102033] focus:border-[#00b4d8] focus:outline-none"
            />
            <button
              type="submit"
              aria-label="送信"
              className="flex cursor-pointer items-center justify-center rounded-lg border-2 border-[#102033] bg-[#00b4d8] px-2.5 text-white hover:bg-[#19c4e6]"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </aside>
      )}

      {/* Mobile Touch Controls */}
      {isTouchViewport && (
        <>
          <div
            ref={joyBaseRef}
            onTouchStart={(e) => {
              e.stopPropagation();
              const t = e.changedTouches[0];
              if (!t) return;
              joyTouchId.current = t.identifier;
              handleJoyMove(t.clientX, t.clientY);
            }}
            onTouchMove={(e) => {
              e.stopPropagation();
              for (let i = 0; i < e.changedTouches.length; i++) {
                const t = e.changedTouches[i];
                if (t.identifier === joyTouchId.current) {
                  handleJoyMove(t.clientX, t.clientY);
                }
              }
            }}
            onTouchEnd={(e) => {
              e.stopPropagation();
              resetJoy();
            }}
            className="absolute bottom-5 left-5 h-28 w-28 rounded-full border-3 border-[#102033] pointer-events-auto flex items-center justify-center"
            style={{ backgroundColor: 'rgba(16, 32, 51, 0.45)' }}
          >
            <div
              className="h-12 w-12 rounded-full border-2 border-[#102033] bg-white shadow-md"
              style={{ transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)` }}
            />
          </div>

          <div className="absolute bottom-5 right-5 flex flex-col items-end gap-2 pointer-events-auto">
            <div className="flex items-center gap-2">
              {specialReady && (
                <button
                  type="button"
                  onTouchStart={(e) => {
                    e.stopPropagation();
                    onTriggerSpecial();
                  }}
                  className="h-12 w-12 rounded-full border-3 border-[#102033] bg-[#ffb703] text-[11px] font-black text-[#102033] shadow-[0_3px_0_#102033]"
                >
                  SP!
                </button>
              )}
              <button
                type="button"
                onTouchStart={(e) => {
                  e.stopPropagation();
                  onTriggerBomb();
                }}
                className="h-12 w-12 rounded-full border-3 border-[#102033] bg-white text-[11px] font-black text-[#102033] shadow-[0_3px_0_#102033]"
              >
                ボム
              </button>
              <button
                type="button"
                onTouchStart={(e) => {
                  e.stopPropagation();
                  onTriggerJump();
                }}
                className="h-12 w-12 rounded-full border-3 border-[#102033] bg-[#38d399] text-[11px] font-black text-[#102033] shadow-[0_3px_0_#102033]"
              >
                跳ぶ
              </button>
            </div>
            <div className="flex items-end gap-2.5">
              <button
                type="button"
                onTouchStart={(e) => {
                  e.stopPropagation();
                  onTouchSubmerge(true);
                }}
                onTouchEnd={(e) => {
                  e.stopPropagation();
                  onTouchSubmerge(false);
                }}
                className="h-16 w-16 rounded-full border-3 border-[#102033] bg-[#00b4d8] text-xs font-black text-white shadow-[0_4px_0_#102033] active:translate-y-0.5"
              >
                潜伏
              </button>
              <button
                type="button"
                onTouchStart={(e) => {
                  e.stopPropagation();
                  onTouchShoot(true);
                }}
                onTouchEnd={(e) => {
                  e.stopPropagation();
                  onTouchShoot(false);
                }}
                className="h-20 w-20 rounded-full border-3 border-[#102033] bg-[#ff5a1f] text-sm font-black text-white shadow-[0_4px_0_#102033] active:translate-y-0.5"
              >
                発射
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
