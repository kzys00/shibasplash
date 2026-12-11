import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Check, Copy, MapPin, MessageSquare, Send, Settings, Swords, Volume2, VolumeX } from 'lucide-react';
import { STAGE_LIST } from '../game/stages';
import type { ChatMessage, HudSnapshot, MatchConfig, RoomMode, StageId } from '../game/types';
import { getWeaponSpec } from '../game/weapons';

interface WaitingRoomOverlayProps {
  hud: HudSnapshot;
  mode: RoomMode;
  isHost: boolean;
  roomCode: string;
  config: MatchConfig;
  chatMessages: ChatMessage[];
  muted: boolean;
  onToggleMute: () => void;
  onUpdateConfig: (partial: Partial<MatchConfig>) => void;
  onStartMatch: () => void;
  onBackToTitle: () => void;
  onSendChat: (text: string) => void;
  onJoystick: (x: number, y: number) => void;
  onTouchShoot: (held: boolean) => void;
  onTouchSubmerge: (held: boolean) => void;
  onTriggerJump: () => void;
  onTriggerBomb: () => void;
}

export function WaitingRoomOverlay({
  hud,
  mode,
  isHost,
  roomCode,
  config,
  chatMessages,
  muted,
  onToggleMute,
  onUpdateConfig,
  onStartMatch,
  onBackToTitle,
  onSendChat,
  onJoystick,
  onTouchShoot,
  onTouchSubmerge,
  onTriggerJump,
  onTriggerBomb,
}: WaitingRoomOverlayProps) {
  const [chatText, setChatText] = useState('');
  const [copied, setCopied] = useState(false);
  const [isTouchViewport, setIsTouchViewport] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'none' | 'settings' | 'chat'>('none');
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const joyBaseRef = useRef<HTMLDivElement>(null);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyTouchId = useRef<number | null>(null);

  const canEdit = isHost || mode === 'solo';
  const selectedStage = STAGE_LIST.find((s) => s.id === config.stageId) ?? STAGE_LIST[0];
  const weaponSpec = getWeaponSpec(hud.localWeapon);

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

  const handleCopy = async () => {
    if (!roomCode || mode === 'solo') return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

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
      {/* Top-Left Zone Indicator + Room Info */}
      <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5 max-w-[min(420px,68vw)]">
        <div className="flex flex-wrap items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={onBackToTitle}
            className="flex cursor-pointer items-center gap-1 rounded-xl border-3 border-[#102033] bg-white px-2.5 py-1.5 text-xs font-black text-[#102033] shadow-[0_3px_0_#102033] hover:bg-slate-100"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>タイトル</span>
          </button>

          {mode !== 'solo' && roomCode && (
            <button
              type="button"
              onClick={handleCopy}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl border-3 border-[#102033] bg-[#fffdf7] px-2.5 py-1.5 text-xs font-black text-[#102033] shadow-[0_3px_0_#102033]"
            >
              <span className="tracking-wider tabular-nums">{roomCode}</span>
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            aria-label={muted ? 'ミュート解除' : 'ミュート'}
            onClick={onToggleMute}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-xl border-3 border-[#102033] bg-white text-[#102033] shadow-[0_3px_0_#102033]"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>

        {/* Live Zone Status Banner */}
        <div
          className="rounded-xl border-3 border-[#102033] px-3 py-2 shadow-[0_4px_0_#102033]"
          style={{
            backgroundColor: hud.waitingInPracticeZone
              ? 'rgba(255, 90, 31, 0.94)'
              : 'rgba(16, 32, 51, 0.9)',
          }}
          data-testid="waiting-zone-badge"
        >
          <div className="flex items-center gap-2 text-xs sm:text-sm font-black text-white">
            <Swords className="w-4 h-4 shrink-0 text-[#ffe066]" />
            <span>
              {hud.waitingInPracticeZone
                ? '試し撃ちスペース（武器ON・撃破なし）'
                : '教室エリア（チャット空間・武器OFF）'}
            </span>
          </div>
          <p className="text-[10px] sm:text-[11px] font-bold text-white/85 mt-0.5">
            {hud.waitingInPracticeZone
              ? `装備ブキ「${weaponSpec.name}」で試し撃ちOK！ダメージは入りません`
              : 'ここは会話専用スペースです。右の扉の先でブキの試し撃ちができます'}
          </p>
        </div>

        {/* Desktop Pointer Lock Hint */}
        {!isTouchViewport && (
          <div
            className="inline-flex self-start rounded-lg border-2 border-[#102033] px-2.5 py-1 text-[10px] font-extrabold text-white"
            style={{ backgroundColor: 'rgba(16, 32, 51, 0.8)' }}
          >
            {hud.pointerLocked
              ? 'マウスルック有効中 · Esc / Tab でカーソル解除'
              : '3D画面クリックで視点ロック · WASD 移動 · Space ジャンプ'}
          </div>
        )}
      </div>

      {/* Center Reticle + Ink Tank Gauge when walking in Classroom / Practice Space */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
        <svg viewBox="0 0 36 36" className="w-8 h-8">
          <circle cx="18" cy="18" r="9" fill="none" stroke="#102033" strokeWidth="3.5" opacity="0.6" />
          <circle
            cx="18"
            cy="18"
            r="9"
            fill="none"
            stroke={hud.waitingInPracticeZone ? '#ff5a1f' : '#00b4d8'}
            strokeWidth="2"
          />
          <circle cx="18" cy="18" r="2" fill="#ffffff" stroke="#102033" strokeWidth="1" />
        </svg>

        {hud.waitingInPracticeZone && (
          <div
            className="absolute -left-12 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1 rounded-xl border-2 border-[#102033] px-1.5 py-1.5"
            style={{ backgroundColor: 'rgba(16, 32, 51, 0.84)' }}
          >
            <div className="relative h-16 w-3 overflow-hidden rounded-full bg-slate-800 border border-white/30">
              <div
                className="absolute bottom-0 left-0 right-0 transition-all duration-75"
                style={{
                  height: `${Math.max(0, Math.min(100, hud.localInk))}%`,
                  backgroundColor: hud.localTeam === 'orange' ? '#ff5a1f' : '#00b4d8',
                }}
              />
            </div>
            <span className="text-[9px] font-black text-white tabular-nums">{hud.localInk}%</span>
          </div>
        )}
      </div>

      {/* Mobile Toggle Buttons (Top-Right) */}
      {isTouchViewport && (
        <div className="absolute top-2.5 right-2.5 flex items-center gap-1.5 pointer-events-auto">
          <button
            type="button"
            onClick={() => setMobilePanel((p) => (p === 'settings' ? 'none' : 'settings'))}
            className="flex cursor-pointer items-center gap-1 rounded-xl border-3 border-[#102033] bg-[#ffb703] px-2.5 py-1.5 text-xs font-black text-[#102033] shadow-[0_3px_0_#102033]"
          >
            <Settings className="w-4 h-4" />
            <span>{canEdit ? '設定・開始' : 'ルール'}</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePanel((p) => (p === 'chat' ? 'none' : 'chat'))}
            className="flex cursor-pointer items-center gap-1 rounded-xl border-3 border-[#102033] bg-white px-2.5 py-1.5 text-xs font-black text-[#102033] shadow-[0_3px_0_#102033]"
          >
            <MessageSquare className="w-4 h-4" />
            <span>チャット</span>
          </button>
        </div>
      )}

      {/* Right-Side Stack: Host Settings Menu + Live Campus Chat */}
      <div className="absolute top-14 sm:top-2.5 right-2.5 bottom-2.5 flex flex-col justify-between items-end gap-2 pointer-events-none">
        {/* Host Settings Panel (Top-Right) */}
        {(!isTouchViewport || mobilePanel === 'settings') && (
          <section
            aria-label="ホスト設定メニュー"
            className="w-72 sm:w-80 rounded-2xl border-3 border-[#102033] p-3 shadow-[0_6px_0_#102033] pointer-events-auto overflow-y-auto max-h-[54vh]"
            style={{ backgroundColor: 'rgba(255, 253, 247, 0.95)' }}
          >
            <div className="flex items-center justify-between border-b-2 border-[#102033]/15 pb-1.5 mb-2">
              <div className="flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#ff5a1f]" />
                <h2 className="text-xs sm:text-sm font-black text-[#102033]">
                  {canEdit ? 'マッチ設定（ホスト）' : '現在のマッチ設定'}
                </h2>
              </div>
              <span className="text-[10px] font-extrabold text-[#007799]">
                {selectedStage.width}×{selectedStage.depth}m
              </span>
            </div>

            {canEdit ? (
              <div className="space-y-2.5">
                {/* Stage List */}
                <div className="space-y-1">
                  <div className="text-[11px] font-extrabold text-[#102033]/75">マップ選択</div>
                  <div className="grid grid-cols-1 gap-1">
                    {STAGE_LIST.map((s) => {
                      const active = s.id === config.stageId;
                      return (
                        <button
                          key={s.id}
                          type="button"
                          data-stage={s.id}
                          onClick={() => onUpdateConfig({ stageId: s.id as StageId })}
                          className={`flex items-center justify-between cursor-pointer rounded-lg border-2 px-2.5 py-1.5 text-left transition-colors ${
                            active
                              ? 'border-[#102033] bg-[#dff6ff]'
                              : 'border-[#102033]/20 bg-white hover:border-[#102033]'
                          }`}
                        >
                          <span className="text-[11px] font-black text-[#102033] truncate pr-2">
                            {s.name}
                          </span>
                          <span className="text-[10px] font-extrabold text-[#007799] shrink-0">
                            {s.width}×{s.depth}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Duration & CPU Row */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-[#102033]">時間</span>
                  <div className="flex gap-1">
                    {[60, 90, 120, 180].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => onUpdateConfig({ durationSec: sec })}
                        className={`cursor-pointer rounded-lg border-2 border-[#102033] px-2 py-0.5 text-[11px] font-black tabular-nums ${
                          config.durationSec === sec
                            ? 'bg-[#102033] text-white'
                            : 'bg-white text-[#102033]'
                        }`}
                      >
                        {sec}秒
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold text-[#102033]">CPU</span>
                  <div className="flex gap-1">
                    {(mode === 'solo' ? [1, 3, 5] : [0, 1, 2, 3]).map((cnt) => (
                      <button
                        key={cnt}
                        type="button"
                        onClick={() => onUpdateConfig({ cpuCount: cnt })}
                        className={`cursor-pointer rounded-lg border-2 border-[#102033] px-2 py-0.5 text-[11px] font-black tabular-nums ${
                          config.cpuCount === cnt
                            ? 'bg-[#102033] text-white'
                            : 'bg-white text-[#102033]'
                        }`}
                      >
                        {cnt === 0 ? 'なし' : `${cnt}体`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Large Host Start Button */}
                <button
                  type="button"
                  data-start="true"
                  onClick={onStartMatch}
                  className="w-full cursor-pointer rounded-xl border-3 border-[#102033] bg-[#ff5a1f] px-4 py-3 text-base sm:text-lg font-black text-white shadow-[0_5px_0_#102033] transition-transform active:translate-y-0.5 hover:bg-[#ff6d38]"
                >
                  準備OK！（バトル開始！）
                </button>
              </div>
            ) : (
              <div className="space-y-2 text-xs font-bold text-[#102033]">
                <div className="rounded-xl border-2 border-[#102033]/20 bg-white px-3 py-2">
                  <div className="text-[10px] text-[#102033]/65">ステージ</div>
                  <div className="font-black text-sm">{selectedStage.name}</div>
                </div>
                <div className="flex gap-2">
                  <div className="flex-1 rounded-xl border-2 border-[#102033]/20 bg-white px-3 py-1.5">
                    <div className="text-[10px] text-[#102033]/65">プレイ時間</div>
                    <div className="font-black tabular-nums">{config.durationSec}秒</div>
                  </div>
                  <div className="flex-1 rounded-xl border-2 border-[#102033]/20 bg-white px-3 py-1.5">
                    <div className="text-[10px] text-[#102033]/65">CPU</div>
                    <div className="font-black tabular-nums">{config.cpuCount}体</div>
                  </div>
                </div>
                <div className="rounded-xl border-2 border-[#102033] bg-[#fff3d6] px-3 py-2 text-center font-black">
                  ホストが設定中です...
                  <br />
                  チャットや試し撃ちして待とう！
                </div>
              </div>
            )}
          </section>
        )}

        {/* Live Classroom Chat (Bottom-Right) */}
        {(!isTouchViewport || mobilePanel === 'chat') && (
          <aside
            aria-label="教室チャット"
            className="w-72 sm:w-80 h-44 sm:h-48 flex flex-col rounded-2xl border-3 border-[#102033] shadow-[0_6px_0_#102033] pointer-events-auto overflow-hidden mt-auto"
            style={{ backgroundColor: 'rgba(255, 253, 247, 0.94)' }}
          >
            <div className="flex items-center justify-between border-b-2 border-[#102033]/15 bg-[#102033] px-3 py-1.5 text-xs font-black text-white">
              <span>教室チャット</span>
              <span className="text-[10px] text-[#56d8f5]">
                {mode === 'solo' ? 'SOLO' : 'P2P LIVE'}
              </span>
            </div>

            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto p-2 space-y-1 text-xs"
              data-testid="waiting-chat-list"
            >
              {chatMessages.length === 0 ? (
                <p className="text-[#102033]/55 font-bold text-center py-3">
                  チャットで作戦会議しよう！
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
                          style={{ color: msg.team === 'orange' ? '#d9480f' : '#007799' }}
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
                aria-label="教室チャットメッセージ"
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="メッセージを入力..."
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
      </div>

      {/* Mobile Host Floating Start Button (always accessible when touch viewport & panel closed) */}
      {isTouchViewport && canEdit && mobilePanel === 'none' && (
        <div className="fixed bottom-28 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            data-start="true"
            onClick={onStartMatch}
            className="cursor-pointer rounded-xl border-3 border-[#102033] bg-[#ff5a1f] px-5 py-2 text-sm font-black text-white shadow-[0_4px_0_#102033]"
          >
            準備OK！（開始）
          </button>
        </div>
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
              <button
                type="button"
                onTouchStart={(e) => {
                  e.stopPropagation();
                  onTriggerBomb();
                }}
                className="h-11 w-11 rounded-full border-3 border-[#102033] bg-white text-[11px] font-black text-[#102033] shadow-[0_3px_0_#102033]"
              >
                ボム
              </button>
              <button
                type="button"
                onTouchStart={(e) => {
                  e.stopPropagation();
                  onTriggerJump();
                }}
                className="h-11 w-11 rounded-full border-3 border-[#102033] bg-[#38d399] text-[11px] font-black text-[#102033] shadow-[0_3px_0_#102033]"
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
                className="h-14 w-14 rounded-full border-3 border-[#102033] bg-[#00b4d8] text-xs font-black text-white shadow-[0_4px_0_#102033]"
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
                className="h-18 w-18 rounded-full border-3 border-[#102033] bg-[#ff5a1f] text-sm font-black text-white shadow-[0_4px_0_#102033]"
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
