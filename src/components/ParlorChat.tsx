import { useEffect, useRef, useState } from 'react';
import { Bot, MessageCircle, Send, Smile, X } from 'lucide-react';
import { ChatMessage } from '../game/types';

interface ParlorChatProps {
  isOpen: boolean;
  messages: ChatMessage[];
  currentUserUid: string;
  unreadCount: number;
  disabled?: boolean;
  onToggleOpen: () => void;
  onSendMessage: (text: string) => void;
}

const PARLOR_EMOJIS = [
  '😏',
  '🤫',
  '👀',
  '😂',
  '🤥',
  '👑',
  '🕵️',
  '🎭',
  '🔥',
  '💀',
  '😱',
  '🤷',
  '😅',
  '🎯',
  '🛡️',
  '💰',
  '🃏',
  '🫡',
];

const BLUFF_PROMPTS = [
  "I'm definitely safe 😇",
  "Someone's bluffing 🤥",
  'I am the King 👑',
  'Trust me 🤝',
  'Wrong pick incoming 😏',
  'Watch the quiet one 👀',
];

export function ParlorChat({
  isOpen,
  messages,
  currentUserUid,
  unreadCount,
  disabled,
  onToggleOpen,
  onSendMessage,
}: ParlorChatProps) {
  const [draft, setDraft] = useState('');
  const [showEmojis, setShowEmojis] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [isOpen, messages.length]);

  const handleSend = (overrideText?: string) => {
    const raw = (overrideText ?? draft).trim();
    if (!raw || disabled) return;
    const now = Date.now();
    if (now < cooldownUntil) return;
    setCooldownUntil(now + 800);
    onSendMessage(raw.slice(0, 180));
    if (!overrideText) {
      setDraft('');
      setShowEmojis(false);
    }
  };

  const formatTime = (ms: number) => {
    const d = new Date(ms);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  return (
    <>
      {/* Collapsed Floating Toggle Button */}
      {!isOpen && (
        <button
          onClick={onToggleOpen}
          aria-label="Open bluff chat"
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#1a1322]/94 border border-[#d4a24c]/45 text-xs font-semibold text-[#f5efe2] shadow-xl hover:border-[#ecc372] hover:bg-[#241a30] transition-colors cursor-pointer"
        >
          <MessageCircle className="w-4 h-4 text-[#d4a24c]" />
          <span>Bluff Chat</span>
          {unreadCount > 0 && (
            <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-[#d4a24c] text-[#1a1109] font-mono text-[10px] font-bold flex items-center justify-center tabular-nums">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      )}

      {/* Collapsible Right-Side Drawer */}
      {isOpen && (
        <aside className="fixed top-16 right-4 bottom-20 z-30 w-[320px] max-w-[92vw] flex flex-col rounded-xl border border-[#d4a24c]/38 bg-[#150f1c]/96 shadow-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#d4a24c]/20 flex items-center justify-between bg-[#1b1324]">
            <div className="flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-[#d4a24c]" />
              <div>
                <h3 className="text-xs font-display font-bold tracking-wide text-[#f5efe2]">
                  Parlor Bluff Chat
                </h3>
                <p className="text-[10px] text-[#b8ac98]">Confuse rivals &amp; send emojis</p>
              </div>
            </div>
            <button
              onClick={onToggleOpen}
              aria-label="Close bluff chat"
              className="p-1 rounded-md text-[#b8ac98] hover:text-[#f5efe2] hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto parlor-scroll px-3 py-3 space-y-2">
            {messages.length === 0 && (
              <div className="text-center text-xs text-[#9e927f] py-8 px-4 leading-relaxed">
                Drop a bluff, emoji, or fake accusation to throw everyone off!
              </div>
            )}
            {messages.map((msg) => {
              const isMine = !msg.isBot && msg.senderUid === currentUserUid;
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 text-[10px] text-[#a99b84] mb-0.5 px-1">
                    {msg.isBot && <Bot className="w-3 h-3 text-[#6393d4]" />}
                    <span className="font-semibold text-[#d8ccb6] truncate max-w-[140px]">
                      {msg.senderName}
                    </span>
                    <span className="font-mono">{formatTime(msg.createdAtMs)}</span>
                  </div>
                  <div
                    className={`max-w-[88%] rounded-lg px-3 py-1.5 text-xs leading-relaxed break-words border ${
                      isMine
                        ? 'bg-[#d4a24c]/22 border-[#d4a24c]/45 text-[#fff6e3]'
                        : msg.isBot
                          ? 'bg-[#1f192d] border-[#6393d4]/30 text-[#e4e9f7]'
                          : 'bg-[#22192b] border-white/10 text-[#efe5d0]'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })}
            <div ref={listEndRef} />
          </div>

          {/* Quick Bluff Prompts */}
          <div className="px-3 pt-2 pb-1 border-t border-[#d4a24c]/14 flex gap-1.5 overflow-x-auto parlor-scroll">
            {BLUFF_PROMPTS.map((line) => (
              <button
                key={line}
                onClick={() => handleSend(line)}
                disabled={disabled}
                className="shrink-0 px-2.5 py-1 rounded-full bg-[#241a2e] hover:bg-[#332442] border border-[#d4a24c]/25 text-[10px] text-[#e7d6b3] transition-colors cursor-pointer disabled:opacity-50"
              >
                {line}
              </button>
            ))}
          </div>

          {/* Emoji Picker Drawer */}
          {showEmojis && (
            <div className="px-3 py-2 border-t border-[#d4a24c]/14 bg-[#1a1322] grid grid-cols-6 gap-1">
              {PARLOR_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  onClick={() => setDraft((prev) => `${prev}${emoji}`.slice(0, 180))}
                  className="py-1.5 rounded-md hover:bg-white/10 text-base transition-colors cursor-pointer"
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {/* Composer */}
          <div className="p-2.5 border-t border-[#d4a24c]/20 bg-[#181120] flex items-center gap-1.5">
            <button
              onClick={() => setShowEmojis((s) => !s)}
              aria-label="Toggle emoji picker"
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                showEmojis
                  ? 'bg-[#d4a24c]/25 border-[#d4a24c] text-[#f5ca60]'
                  : 'border-white/12 text-[#c4b7a0] hover:text-[#f5efe2]'
              }`}
            >
              <Smile className="w-4 h-4" />
            </button>
            <input
              type="text"
              value={draft}
              maxLength={180}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Bluff or send emoji..."
              className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-[#110c16] border border-[#d4a24c]/25 text-xs text-[#f5efe2] placeholder-[#726557] focus:outline-none focus:border-[#d4a24c]"
            />
            <button
              onClick={() => handleSend()}
              disabled={disabled || !draft.trim()}
              aria-label="Send message"
              className="p-2 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}
    </>
  );
}
