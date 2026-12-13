import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, Check, Copy, Crown, MapPin, Minus, Plus, Send, Sparkles, Swords, Users, Volume2, VolumeX } from 'lucide-react';
import { CPU_LEVEL_SPECS, MAX_ROOM_PLAYERS } from '../game/rules';
import { STAGE_LIST } from '../game/stages';
import type { ChatMessage, CpuLevel, MatchConfig, RosterMember, RoomMode, StageId, TeamPalette } from '../game/types';

interface HostSetupScreenProps {
  mode: RoomMode;
  roomCode: string;
  config: MatchConfig;
  roster: RosterMember[];
  teamPalette: TeamPalette;
  chatMessages: ChatMessage[];
  muted: boolean;
  onToggleMute: () => void;
  onUpdateConfig: (partial: Partial<MatchConfig>) => void;
  onStartMatch: () => void;
  onBackToWeaponSelect: () => void;
  onBackToTitle: () => void;
  onSendChat: (text: string) => void;
}

export function HostSetupScreen({
  mode,
  roomCode,
  config,
  roster,
  teamPalette,
  chatMessages,
  muted,
  onToggleMute,
  onUpdateConfig,
  onStartMatch,
  onBackToWeaponSelect,
  onBackToTitle,
  onSendChat,
}: HostSetupScreenProps) {
  const [copied, setCopied] = useState(false);
  const [chatText, setChatText] = useState('');
  const chatScrollRef = useRef<HTMLDivElement>(null);

  const selectedStage = STAGE_LIST.find((s) => s.id === config.stageId) ?? STAGE_LIST[0];
  const humans = roster.filter((m) => !m.isCpu);
  const maxCpus = Math.max(0, MAX_ROOM_PLAYERS - humans.length);
  const clampedCpuCount = Math.max(0, Math.min(maxCpus, config.cpuCount));
  const totalPlayers = humans.length + clampedCpuCount;
  const waitingGuests = humans.filter((m) => !m.isHost);
  const unreadyGuests = waitingGuests.filter((m) => !m.ready);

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

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 pointer-events-none select-none overflow-y-auto">
      {/* Top Bar */}
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={onBackToWeaponSelect}
            className="flex cursor-pointer items-center gap-1.5 rounded-xl border-3 border-[#102033] bg-white px-3 py-1.5 text-xs sm:text-sm font-black text-[#102033] shadow-[0_4px_0_#102033] hover:bg-slate-100"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>ブキ変更</span>
          </button>

          <button
            type="button"
            onClick={onBackToTitle}
            className="cursor-pointer rounded-xl border-3 border-[#102033] bg-slate-100 px-3 py-1.5 text-xs font-black text-[#102033] shadow-[0_4px_0_#102033] hover:bg-slate-200"
          >
            タイトルへ
          </button>

          <button
            type="button"
            data-mute-toggle="true"
            aria-label={muted ? '音声ミュート解除' : '音声ミュート'}
            onClick={onToggleMute}
            className="flex cursor-pointer items-center gap-1 rounded-xl border-3 border-[#102033] bg-white px-2.5 py-1.5 text-xs font-black text-[#102033] shadow-[0_4px_0_#102033] hover:bg-slate-100"
          >
            {muted ? <VolumeX className="w-4 h-4 text-rose-500" /> : <Volume2 className="w-4 h-4 text-[#007799]" />}
          </button>

          <div
            className="rounded-xl border-3 border-[#102033] px-3.5 py-1.5 shadow-[0_4px_0_#102033]"
            style={{ backgroundColor: 'rgba(16, 32, 51, 0.92)' }}
          >
            <div className="flex items-center gap-1 text-[10px] font-bold text-[#ffd166]">
              <Crown className="w-3 h-3" />
              <span>{mode === 'solo' ? 'ひとり練習 · ステージ設定' : 'ホスト設定メニュー'}</span>
            </div>
            <div className="font-pop-display text-sm sm:text-base font-black text-white">
              マップ＆CPU設定（最大8人）
            </div>
          </div>

          {mode !== 'solo' && roomCode && (
            <div className="flex items-center gap-2 rounded-xl border-3 border-[#102033] bg-[#fffdf7] px-3 py-1.5 shadow-[0_4px_0_#102033]">
              <div>
                <div className="text-[9px] font-extrabold text-[#102033]/65">ROOM CODE</div>
                <div className="text-sm font-black tracking-widest text-[#102033] tabular-nums">
                  {roomCode}
                </div>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                className="flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#102033] bg-[#f4efe6] px-2 py-1 text-[11px] font-black text-[#102033] hover:bg-slate-200"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? '済み' : 'コピー'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Participant Wait Status Chips */}
        {mode !== 'solo' && (
          <div
            className="flex flex-wrap items-center gap-1.5 max-w-md rounded-xl border-3 border-[#102033] px-3 py-2 shadow-[0_4px_0_#102033] pointer-events-auto"
            style={{ backgroundColor: 'rgba(255, 253, 247, 0.94)' }}
          >
            <Users className="w-3.5 h-3.5 text-[#007799]" />
            <span className="text-[11px] font-black text-[#102033] mr-1">
              参加者 ({humans.length}/{MAX_ROOM_PLAYERS}人)
            </span>
            {humans.map((m) => (
              <span
                key={m.id}
                className="inline-flex items-center gap-1 rounded-lg border-2 border-[#102033] px-2 py-0.5 text-[11px] font-black text-white"
                style={{ backgroundColor: teamPalette[m.team].hex }}
              >
                {m.isHost && <Crown className="w-3 h-3 text-[#ffe066]" />}
                <span>{m.name}</span>
                <span className="rounded bg-[#102033]/40 px-1 text-[9px]">
                  {m.isHost ? '設定中' : m.ready ? 'ロビー待機' : 'ブキ選択中'}
                </span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Main Content Row: Map + CPU Setup Card & Optional Chat */}
      <div className="my-auto py-3 flex flex-col lg:flex-row items-center lg:items-end justify-center lg:justify-between gap-4">
        <section
          aria-label="マップとCPU設定"
          data-testid="host-setup-card"
          className="w-full max-w-xl rounded-3xl border-4 border-[#102033] p-4 sm:p-5 shadow-[0_8px_0_#102033] pointer-events-auto"
          style={{ backgroundColor: 'rgba(255, 253, 247, 0.96)' }}
        >
          <div className="flex items-center justify-between border-b-2 border-[#102033]/15 pb-2 mb-3">
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#ff5a1f]" />
              <h2 className="font-pop-display text-base sm:text-lg font-black text-[#102033]">
                バトルステージ選択
              </h2>
            </div>
            <span className="rounded-lg border-2 border-[#102033] bg-[#dff6ff] px-2.5 py-0.5 text-xs font-black text-[#007799] tabular-nums">
              {selectedStage.width}×{selectedStage.depth}m
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
            {STAGE_LIST.map((s) => {
              const active = s.id === config.stageId;
              return (
                <button
                  key={s.id}
                  type="button"
                  data-stage={s.id}
                  onClick={() => onUpdateConfig({ stageId: s.id as StageId })}
                  className={`cursor-pointer rounded-xl border-2 p-2.5 text-left transition-all ${
                    s.id === 'mega_campus' ? 'sm:col-span-2' : ''
                  } ${
                    active
                      ? 'border-[#102033] bg-[#dff6ff] shadow-[0_3px_0_#102033] -translate-y-0.5'
                      : 'border-[#102033]/25 bg-white hover:border-[#102033]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1.5">
                    <span className="text-xs font-black text-[#102033] leading-tight">
                      {s.name}
                    </span>
                    <span className="text-[10px] font-extrabold text-[#007799] shrink-0 tabular-nums">
                      {s.width}×{s.depth}m
                    </span>
                  </div>
                  <div className="text-[10px] font-extrabold text-[#ff5a1f] mt-0.5">
                    {s.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          <p className="rounded-xl border-2 border-[#102033]/15 bg-[#f8fafc] px-3 py-1.5 text-[11px] font-bold text-[#102033]/85 mb-3">
            {selectedStage.description}
          </p>

          {/* Duration, Manual CPU Add (up to 8 players), & CPU Level */}
          <div className="space-y-2.5 mb-4">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border-2 border-[#102033]/15 bg-white px-3 py-2">
              <span className="text-xs font-black text-[#102033]">対戦時間</span>
              <div className="flex gap-1">
                {[60, 90, 120, 180].map((sec) => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onUpdateConfig({ durationSec: sec })}
                    className={`cursor-pointer rounded-lg border-2 border-[#102033] px-2 py-0.5 text-[11px] font-black tabular-nums ${
                      config.durationSec === sec
                        ? 'bg-[#102033] text-white'
                        : 'bg-white text-[#102033] hover:bg-slate-100'
                    }`}
                  >
                    {sec}秒
                  </button>
                ))}
              </div>
            </div>

            {/* Manual CPU Add / Remove */}
            <div className="rounded-xl border-2 border-[#102033]/15 bg-white px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Bot className="w-4 h-4 text-[#ff5a1f]" />
                  <div>
                    <div className="text-xs font-black text-[#102033]">
                      CPU手動追加（合計 {totalPlayers} / {MAX_ROOM_PLAYERS}人）
                    </div>
                    <div className="text-[10px] font-bold text-[#102033]/65">
                      人間 {humans.length}人 + CPU {clampedCpuCount}体（最大{maxCpus}体まで）
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label="CPUを1体減らす"
                    data-cpu-dec="true"
                    disabled={clampedCpuCount <= 0}
                    onClick={() => onUpdateConfig({ cpuCount: Math.max(0, clampedCpuCount - 1) })}
                    className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border-2 border-[#102033] bg-slate-100 text-[#102033] hover:bg-slate-200 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Minus className="w-4 h-4" />
                  </button>

                  <span
                    data-testid="cpu-count-label"
                    className="min-w-[54px] text-center text-sm font-black text-[#102033] tabular-nums"
                  >
                    {clampedCpuCount === 0 ? '0体' : `${clampedCpuCount}体`}
                  </span>

                  <button
                    type="button"
                    data-cpu-add="true"
                    disabled={clampedCpuCount >= maxCpus}
                    onClick={() =>
                      onUpdateConfig({ cpuCount: Math.min(maxCpus, clampedCpuCount + 1) })
                    }
                    className="flex cursor-pointer items-center gap-1 rounded-lg border-2 border-[#102033] bg-[#ffb703] px-2.5 py-1 text-xs font-black text-[#102033] shadow-[0_2px_0_#102033] hover:bg-[#ffc733] disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>CPUを追加</span>
                  </button>
                </div>
              </div>
            </div>

            {/* CPU Difficulty Level */}
            <div className="rounded-xl border-2 border-[#102033]/15 bg-white px-3 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-[#007799]" />
                  <span className="text-xs font-black text-[#102033]">CPUレベル（Gemini思考）</span>
                </div>
                <span className="text-[10px] font-bold text-[#007799]">
                  {CPU_LEVEL_SPECS[config.cpuLevel]?.desc}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['easy', 'normal', 'hard'] as CpuLevel[]).map((lvl) => {
                  const spec = CPU_LEVEL_SPECS[lvl];
                  const active = config.cpuLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      data-cpu-level={lvl}
                      onClick={() => onUpdateConfig({ cpuLevel: lvl })}
                      className={`cursor-pointer rounded-lg border-2 border-[#102033] px-2 py-1 text-xs font-black transition-colors ${
                        active
                          ? 'bg-[#00b4d8] text-white shadow-[0_2px_0_#102033]'
                          : 'bg-slate-50 text-[#102033] hover:bg-slate-100'
                      }`}
                    >
                      {spec.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {unreadyGuests.length > 0 && (
            <div className="mb-2.5 rounded-xl border-2 border-[#ffb703] bg-[#fff3d6] px-3 py-1.5 text-center text-xs font-black text-[#102033]">
              あと {unreadyGuests.length} 人がブキ選択中です（全員一斉にバトルへ遷移できます）
            </div>
          )}

          <button
            type="button"
            data-start="true"
            onClick={onStartMatch}
            className="w-full flex items-center justify-center gap-2 cursor-pointer rounded-2xl border-4 border-[#102033] bg-[#ff5a1f] px-5 py-3.5 text-base sm:text-lg font-black text-white shadow-[0_6px_0_#102033] transition-transform active:translate-y-0.5 hover:bg-[#ff6e3a]"
          >
            <Swords className="w-5 h-5" />
            <span>設定完了！全員でバトル開始！</span>
          </button>
        </section>

        {/* Live Campus Chat (Visible in online multiplayer rooms so Host can talk to guests in the classroom) */}
        {mode !== 'solo' && (
          <aside
            aria-label="キャンパスチャット"
            className="w-full max-w-sm lg:w-80 h-56 flex flex-col rounded-2xl border-3 border-[#102033] shadow-[0_6px_0_#102033] pointer-events-auto overflow-hidden"
            style={{ backgroundColor: 'rgba(255, 253, 247, 0.94)' }}
          >
            <div className="flex items-center justify-between border-b-2 border-[#102033]/15 bg-[#102033] px-3 py-1.5 text-xs font-black text-white">
              <span>キャンパスチャット</span>
              <span className="text-[10px] text-[#56d8f5]">P2P LIVE</span>
            </div>

            <div
              ref={chatScrollRef}
              className="flex-1 overflow-y-auto p-2 space-y-1 text-xs"
            >
              {chatMessages.length === 0 ? (
                <p className="text-[#102033]/55 font-bold text-center py-4">
                  教室で待機中のメンバーと会話できます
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
                          style={{ color: teamPalette[msg.team === 'orange' ? 'orange' : 'cyan'].dark }}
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

      <div className="text-center text-[11px] font-extrabold text-[#102033]/75 drop-shadow-sm">
        {mode === 'solo'
          ? '※ ステージとCPUを選んだら、上のボタンからそのままバトルスタート！'
          : '※ 設定を完了すると、ロビー待機中の全プレイヤーが一斉に戦場へ移行します'}
      </div>
    </div>
  );
}
