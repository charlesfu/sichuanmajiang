import React, { useState } from 'react';
import { INTERACTIVE_EMOJIS, SICHUAN_QUICK_CHATS } from '@scmj/shared';
import { MessageCircle, Send, X } from 'lucide-react';

interface ChatOverlayProps {
  onSendChat: (payload: { presetId?: string; text?: string; emoji?: string }) => void;
}

export const ChatOverlay: React.FC<ChatOverlayProps> = ({ onSendChat }) => {
  const [open, setOpen] = useState(false);
  const [customText, setCustomText] = useState('');

  const handleCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customText.trim();
    if (!trimmed) return;
    onSendChat({ text: trimmed });
    setCustomText('');
    setOpen(false);
  };

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-stone-900/90 hover:bg-stone-800 border border-amber-500/35 text-amber-200 text-xs font-semibold flex items-center gap-1.5 shadow-lg transition"
        title="川话快捷聊天与表情"
      >
        <MessageCircle className="w-4 h-4 text-amber-400" />
        <span className="hidden sm:inline">川话互动</span>
      </button>

      {open && (
        <div className="absolute right-0 bottom-11 sm:top-11 sm:bottom-auto z-50 w-72 sm:w-80 bg-stone-950/95 backdrop-blur-md border border-amber-500/40 rounded-2xl shadow-2xl p-3.5 space-y-3">
          <div className="flex items-center justify-between border-b border-stone-800 pb-2">
            <span className="text-xs font-bold text-amber-300">巴蜀茶馆俏皮话 & 表情</span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-stone-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 表情栏 */}
          <div className="grid grid-cols-8 gap-1">
            {INTERACTIVE_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => {
                  onSendChat({ emoji: em });
                  setOpen(false);
                }}
                className="text-xl py-1 rounded-lg hover:bg-stone-800 transition"
              >
                {em}
              </button>
            ))}
          </div>

          {/* 川话快捷语 */}
          <div className="max-h-44 overflow-y-auto space-y-1 pr-0.5">
            {SICHUAN_QUICK_CHATS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSendChat({ presetId: item.id, text: item.text });
                  setOpen(false);
                }}
                className="w-full text-left px-2.5 py-1.5 rounded-lg bg-stone-900/90 hover:bg-emerald-950/80 border border-stone-800 hover:border-emerald-600/50 text-xs text-stone-200 transition"
              >
                “{item.text}”
              </button>
            ))}
          </div>

          {/* 自由打字 */}
          <form onSubmit={handleCustomSubmit} className="flex gap-1.5 pt-1">
            <input
              type="text"
              maxLength={40}
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              placeholder="说点啥子..."
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-stone-900 border border-stone-700 text-xs text-stone-100 focus:outline-none focus:border-amber-400"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-stone-950 font-bold text-xs flex items-center"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
