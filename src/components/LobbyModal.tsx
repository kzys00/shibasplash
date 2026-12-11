import { useState } from 'react';
import { Users, X } from 'lucide-react';
import type { RoomMode } from '../game/types';

interface LobbyModalProps {
  mode: RoomMode;
  statusText: string;
  errorText: string | null;
  onCreatePrivate: () => void;
  onJoinPrivate: (code: string) => void;
  onClose: () => void;
}

export function LobbyModal({
  mode,
  statusText,
  errorText,
  onCreatePrivate,
  onJoinPrivate,
  onClose,
}: LobbyModalProps) {
  const [joinInput, setJoinInput] = useState('');

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4"
      style={{ backgroundColor: 'rgba(16, 32, 51, 0.65)' }}
    >
      <div
        className="w-full max-w-md rounded-2xl border-4 border-[#102033] p-5 shadow-[0_10px_0_#102033]"
        style={{ backgroundColor: '#fffdf7' }}
      >
        <div className="flex items-center justify-between border-b-2 border-[#102033]/15 pb-3 mb-4">
          <div className="flex items-center gap-2">
            <Users className="w-6 h-6 text-[#ff5a1f]" />
            <h2 className="font-pop-display text-lg sm:text-xl font-black text-[#102033]">
              {mode === 'quickplay' ? 'クイックプレイ接続' : 'プライベートルーム'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="閉じる"
            onClick={onClose}
            className="cursor-pointer rounded-lg border-2 border-[#102033] bg-white p-1.5 text-[#102033] hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {errorText && (
          <div className="mb-4 rounded-xl border-2 border-red-700 bg-red-50 px-3.5 py-2.5 text-sm font-bold text-red-800">
            {errorText}
          </div>
        )}

        {mode === 'private' ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={onCreatePrivate}
              className="w-full cursor-pointer rounded-xl border-3 border-[#102033] bg-[#ff5a1f] px-4 py-3 text-base font-black text-white shadow-[0_4px_0_#102033] hover:bg-[#ff6d38]"
            >
              新しいルームを作成する
            </button>

            <div className="flex items-center gap-2 text-xs font-extrabold text-[#102033]/60">
              <div className="h-0.5 flex-1 bg-[#102033]/15" />
              <span>または合言葉で参加</span>
              <div className="h-0.5 flex-1 bg-[#102033]/15" />
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                onJoinPrivate(joinInput);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                aria-label="ルームコード"
                value={joinInput}
                onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
                placeholder="ルームコード (例: AB12CD)"
                maxLength={8}
                className="flex-1 rounded-xl border-2 border-[#102033] bg-white px-3.5 py-2.5 text-base font-black tracking-widest text-[#102033] uppercase focus:outline-none focus:ring-2 focus:ring-[#00b4d8]"
              />
              <button
                type="submit"
                className="cursor-pointer rounded-xl border-3 border-[#102033] bg-[#00b4d8] px-5 py-2.5 text-base font-black text-white shadow-[0_4px_0_#102033] hover:bg-[#1cc7e8]"
              >
                参加する
              </button>
            </form>
            {statusText && (
              <p className="text-center text-sm font-bold text-[#102033]/75">{statusText}</p>
            )}
          </div>
        ) : (
          <div className="py-8 text-center space-y-3">
            <div className="mx-auto h-10 w-10 rounded-full border-4 border-[#00b4d8] border-t-transparent animate-spin" />
            <p className="text-base font-black text-[#102033]">{statusText || '空きルームを検索中...'}</p>
          </div>
        )}
      </div>
    </div>
  );
}
