import { useEffect } from 'react';
import { SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';

interface TitleScreenProps {
  playerName: string;
  muted: boolean;
  onToggleMute: () => void;
  onChangeName: (name: string) => void;
  onQuickPlay: () => void;
  onOpenRoomModal: () => void;
  onSoloPractice: () => void;
  onOpenControls: () => void;
}

export function TitleScreen({
  playerName,
  muted,
  onToggleMute,
  onChangeName,
  onQuickPlay,
  onOpenRoomModal,
  onSoloPractice,
  onOpenControls,
}: TitleScreenProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement instanceof HTMLInputElement) return;
      if (e.code === 'Enter') {
        e.preventDefault();
        onSoloPractice();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onSoloPractice]);

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-start p-6 sm:p-10 pointer-events-none">
      {/* Top-left / Upper composition over calm sky space */}
      <div className="flex flex-col items-start max-w-xl pointer-events-auto">
        <svg
          viewBox="0 0 640 215"
          className="w-full max-w-[540px] h-auto drop-shadow-[0_6px_0_rgba(16,32,51,0.35)]"
          aria-label="芝柏キャンパス・スプラッシュ"
        >
          <path
            d="M44 92 C18 68, 38 28, 86 38 C118 14, 174 20, 198 44 C250 18, 326 24, 368 48 C416 20, 492 26, 536 52 C594 42, 624 88, 594 128 C614 166, 566 196, 512 182 C460 202, 388 194, 342 178 C286 202, 212 196, 168 176 C110 198, 46 184, 34 146 C14 126, 22 104, 44 92 Z"
            fill="#102033"
          />
          <circle cx="56" cy="54" r="16" fill="#ff5a1f" />
          <circle cx="584" cy="48" r="14" fill="#00b4d8" />
          <circle cx="606" cy="144" r="11" fill="#ffb703" />
          <circle cx="30" cy="158" r="10" fill="#00b4d8" />

          <rect x="66" y="34" width="250" height="32" rx="8" fill="#ffb703" stroke="#102033" strokeWidth="4" />
          <text
            x="191"
            y="56"
            textAnchor="middle"
            fill="#102033"
            fontSize="15"
            fontWeight="900"
            letterSpacing="1"
            style={{ fontFamily: '"Mochiy Pop One", sans-serif' }}
          >
            3D学園ナワバリバトル
          </text>

          <text
            x="320"
            y="112"
            textAnchor="middle"
            fill="#ffffff"
            stroke="#102033"
            strokeWidth="10"
            paintOrder="stroke fill"
            fontSize="43"
            fontWeight="900"
            style={{ fontFamily: '"Mochiy Pop One", sans-serif' }}
          >
            芝柏キャンパス
          </text>
          <text
            x="320"
            y="168"
            textAnchor="middle"
            fill="#ff6b2b"
            stroke="#102033"
            strokeWidth="11"
            paintOrder="stroke fill"
            fontSize="56"
            fontWeight="900"
            style={{ fontFamily: '"Cherry Bomb One", "Mochiy Pop One", sans-serif' }}
          >
            スプラッシュ！
          </text>
          <rect x="115" y="177" width="410" height="8" rx="4" fill="#00b4d8" />
        </svg>

        {/* Menu Card */}
        <div
          className="mt-4 w-full max-w-md rounded-2xl border-4 border-[#102033] p-5 shadow-[0_8px_0_#102033]"
          style={{ backgroundColor: 'rgba(255, 252, 244, 0.94)' }}
        >
          <div className="mb-4">
            <label
              htmlFor="player-name-input"
              className="block text-xs font-extrabold tracking-wider text-[#102033] mb-1"
            >
              プレイヤー名
            </label>
            <input
              id="player-name-input"
              type="text"
              maxLength={12}
              value={playerName}
              onChange={(e) => onChangeName(e.target.value)}
              placeholder="プレイヤー"
              className="w-full rounded-xl border-2 border-[#102033] bg-white px-3.5 py-2 text-base font-bold text-[#102033] focus:outline-none focus:ring-2 focus:ring-[#00b4d8]"
            />
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={onQuickPlay}
              className="w-full cursor-pointer rounded-xl border-3 border-[#102033] bg-[#ff5a1f] px-5 py-3 text-lg font-black text-white shadow-[0_4px_0_#102033] transition-transform active:translate-y-0.5 hover:bg-[#ff6d38]"
            >
              クイックプレイ
            </button>

            <button
              type="button"
              onClick={onOpenRoomModal}
              className="w-full cursor-pointer rounded-xl border-3 border-[#102033] bg-[#00b4d8] px-5 py-3 text-lg font-black text-white shadow-[0_4px_0_#102033] transition-transform active:translate-y-0.5 hover:bg-[#19c4e6]"
            >
              ルーム作成・参加
            </button>

            <button
              type="button"
              data-start="true"
              onClick={onSoloPractice}
              className="w-full cursor-pointer rounded-xl border-3 border-[#102033] bg-[#ffb703] px-5 py-3 text-lg font-black text-[#102033] shadow-[0_4px_0_#102033] transition-transform active:translate-y-0.5 hover:bg-[#ffc733]"
            >
              ひとりで練習
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                data-open-controls="true"
                onClick={onOpenControls}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-[#102033] bg-white px-4 py-2 text-sm font-black text-[#102033] shadow-[0_3px_0_#102033] transition-transform active:translate-y-0.5 hover:bg-slate-100"
              >
                <SlidersHorizontal className="w-4 h-4 text-[#007799]" />
                <span>操作・描画軽量化設定</span>
              </button>

              <button
                type="button"
                data-mute-toggle="true"
                aria-label={muted ? '音声ミュート解除' : '音声ミュート'}
                onClick={onToggleMute}
                className="flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border-2 border-[#102033] bg-white px-3.5 py-2 text-sm font-black text-[#102033] shadow-[0_3px_0_#102033] transition-transform active:translate-y-0.5 hover:bg-slate-100"
                title="BGM / 効果音 (Mキー)"
              >
                {muted ? (
                  <VolumeX className="w-4 h-4 text-rose-500" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#007799]" />
                )}
                <span>{muted ? 'OFF' : 'BGM'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
