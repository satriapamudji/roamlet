import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEMO_PERSONAS,
  DEV_BOT_TOKEN,
  TELEGRAM_THEMES,
  signTelegramInitData,
  type BotChatMessage,
  type EmulatorToMiniAppMessage,
  type MainButtonState,
  type MiniAppToEmulatorMessage,
} from '@roamlet/core';

const MINIAPP_ORIGIN_URL = 'http://localhost:5174/?emulator=1';

export const App: React.FC = () => {
  const [personaId, setPersonaId] = useState<number>(DEMO_PERSONAS[0].id);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [airplaneMode, setAirplaneMode] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [startParam, setStartParam] = useState<string | undefined>('trip-tokyo-26');
  const [sheetOpen, setSheetOpen] = useState(true);
  const [backVisible, setBackVisible] = useState(false);
  const [mainButton, setMainButton] = useState<MainButtonState>({ text: '', visible: false });
  const [hapticPulse, setHapticPulse] = useState<string | null>(null);
  const [writeAccessPromptOpen, setWriteAccessPromptOpen] = useState(false);

  const [messages, setMessages] = useState<BotChatMessage[]>([]);
  const [chatInput, setChatInput] = useState('');
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const persona = useMemo(
    () => DEMO_PERSONAS.find((p) => p.id === personaId) ?? DEMO_PERSONAS[0],
    [personaId]
  );

  const signedInitData = useMemo(
    () =>
      signTelegramInitData({
        user: persona,
        botToken: DEV_BOT_TOKEN,
        startParam,
        chatType: 'supergroup',
        chatInstance: '-100987654321',
      }),
    [persona, startParam]
  );

  const viewportHeight = keyboardOpen ? 460 : 720;

  const pushHostInit = useCallback(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    const msg: EmulatorToMiniAppMessage = {
      type: 'ROAMLET_HOST_INIT',
      initData: signedInitData,
      theme,
      themeParams: TELEGRAM_THEMES[theme],
      viewportHeight,
      viewportStableHeight: viewportHeight,
      airplaneMode,
      startParam,
    };
    win.postMessage(msg, '*');
  }, [signedInitData, theme, viewportHeight, airplaneMode, startParam]);

  useEffect(() => {
    pushHostInit();
  }, [pushHostInit]);

  // Listen to messages from apps/miniapp iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent<MiniAppToEmulatorMessage>) => {
      const msg = event.data;
      if (!msg || typeof msg !== 'object' || !('type' in msg)) return;

      if (msg.type === 'ROAMLET_APP_READY') {
        pushHostInit();
      } else if (msg.type === 'ROAMLET_APP_BACK_BUTTON') {
        setBackVisible(msg.visible);
      } else if (msg.type === 'ROAMLET_APP_MAIN_BUTTON') {
        setMainButton(msg.state);
      } else if (msg.type === 'ROAMLET_APP_HAPTIC') {
        setHapticPulse(msg.style);
        setTimeout(() => setHapticPulse(null), 500);
      } else if (msg.type === 'ROAMLET_APP_REQUEST_WRITE_ACCESS') {
        setWriteAccessPromptOpen(true);
      } else if (msg.type === 'ROAMLET_APP_CLOSE') {
        setSheetOpen(false);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [pushHostInit]);

  const fetchChat = useCallback(async () => {
    try {
      const res = await fetch('/api/bot/messages');
      if (res.ok) {
        const data = (await res.json()) as { messages: BotChatMessage[] };
        setMessages(data.messages);
      }
    } catch {
      // Ignore polling hiccups
    }
  }, []);

  useEffect(() => {
    void fetchChat();
    const id = window.setInterval(() => void fetchChat(), 2500);
    return () => window.clearInterval(id);
  }, [fetchChat]);

  const sendChatCommand = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;
    const senderName = [persona.first_name, persona.last_name].filter(Boolean).join(' ');
    await fetch('/api/bot/command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: trimmed, senderUserId: persona.id, senderName }),
    });
    setChatInput('');
    await fetchChat();
  };

  const launchMiniApp = (tripStartParam?: string) => {
    setStartParam(tripStartParam);
    setSheetOpen(true);
  };

  const resolveWriteAccess = (granted: boolean) => {
    setWriteAccessPromptOpen(false);
    iframeRef.current?.contentWindow?.postMessage(
      { type: 'ROAMLET_HOST_WRITE_ACCESS_RESULT', granted } satisfies EmulatorToMiniAppMessage,
      '*'
    );
  };

  const themeColors = TELEGRAM_THEMES[theme];

  return (
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100">
      {/* Top Dev Controls */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-slate-900 px-4 py-2.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-sky-500 font-black text-slate-950">
            R
          </span>
          <div>
            <div className="text-sm font-bold text-white">Roamlet Telegram Host Emulator</div>
            <div className="text-[11px] text-slate-400">
              Offline TMA WebView + Mock Bot API · Real HMAC-SHA-256 initData
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1">
            <span className="text-slate-400">Persona:</span>
            <select
              value={personaId}
              onChange={(e) => setPersonaId(Number(e.target.value))}
              className="bg-transparent font-semibold text-sky-300 focus:outline-none"
            >
              {DEMO_PERSONAS.map((p) => (
                <option key={p.id} value={p.id} className="bg-slate-900 text-white">
                  {p.first_name} {p.last_name} (@{p.username})
                </option>
              ))}
            </select>
          </label>

          <button
            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 font-medium hover:bg-slate-700"
          >
            Theme: {theme === 'dark' ? '🌙 Dark' : '☀️ Light'}
          </button>

          <button
            onClick={() => setKeyboardOpen((k) => !k)}
            className={`rounded-lg border px-2.5 py-1.5 font-medium ${
              keyboardOpen
                ? 'border-sky-500 bg-sky-500/20 text-sky-300'
                : 'border-slate-700 bg-slate-800 hover:bg-slate-700'
            }`}
          >
            ⌨ Keyboard: {keyboardOpen ? 'Open' : 'Closed'}
          </button>

          <button
            onClick={() => setAirplaneMode((a) => !a)}
            className={`rounded-lg border px-2.5 py-1.5 font-semibold ${
              airplaneMode
                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                : 'border-slate-700 bg-slate-800 hover:bg-slate-700'
            }`}
          >
            ✈ Airplane Mode: {airplaneMode ? 'ON' : 'OFF'}
          </button>
        </div>
      </header>

      {/* Split Workspace: Left Group Chat | Right Mobile WebView */}
      <div className="mx-auto grid w-full max-w-7xl flex-1 gap-6 p-4 lg:grid-cols-12">
        {/* Left Pane: Simulated Telegram Group Chat */}
        <section className="flex h-[820px] flex-col rounded-2xl border border-slate-800 bg-[#0e1621] lg:col-span-7">
          <div className="flex items-center justify-between border-b border-white/10 bg-[#17212b] px-4 py-3 rounded-t-2xl">
            <div>
              <h2 className="text-sm font-bold text-white">Tokyo &amp; Lisbon Crew (Group Chat)</h2>
              <p className="text-[11px] text-slate-400">
                4 members + @RoamletBot · Click any inline button to deep-link into the Mini App
              </p>
            </div>
            <button
              onClick={() => launchMiniApp(undefined)}
              className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
            >
              Open Menu App
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[85%] rounded-2xl p-3 text-xs ${
                  m.senderType === 'bot'
                    ? 'bg-[#182533] text-slate-100'
                    : m.senderUserId === persona.id
                      ? 'ml-auto bg-[#2b5278] text-white'
                      : 'bg-[#1e2c3a] text-slate-100'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-4 text-[11px]">
                  <span className="font-bold text-sky-300">
                    {m.senderType === 'bot' ? '🤖 RoamletBot' : m.senderName}
                  </span>
                  <span className="text-[10px] opacity-60">
                    {new Date(m.createdAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <div className="whitespace-pre-line leading-relaxed">{m.text}</div>

                {m.buttons.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {m.buttons.map((btn, idx) => (
                      <button
                        key={`${m.id}-btn-${idx}`}
                        onClick={() => launchMiniApp(btn.startParam)}
                        className="rounded-lg bg-sky-500/20 px-3 py-1.5 text-xs font-semibold text-sky-300 ring-1 ring-sky-400/40 hover:bg-sky-500/30"
                      >
                        {btn.text} ↗
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Quick Slash Commands + Input */}
          <div className="space-y-2 border-t border-white/10 bg-[#17212b] p-3 rounded-b-2xl">
            <div className="flex flex-wrap gap-1.5">
              {['/trips', '/digest', '/balance', '/help'].map((cmd) => (
                <button
                  key={cmd}
                  onClick={() => void sendChatCommand(cmd)}
                  className="rounded-md bg-white/10 px-2.5 py-1 font-mono text-[11px] text-sky-300 hover:bg-white/15"
                >
                  {cmd}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendChatCommand(chatInput);
              }}
              className="flex gap-2"
            >
              <input
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder={`Message as ${persona.first_name} or type /balance...`}
                className="flex-1 rounded-xl border border-white/10 bg-[#0e1621] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400"
              >
                Send
              </button>
            </form>
          </div>
        </section>

        {/* Right Pane: Mobile Telegram WebView Phone Shell */}
        <section className="flex flex-col items-center lg:col-span-5">
          <div className="relative flex h-[820px] w-[390px] flex-col overflow-hidden rounded-[36px] border-[6px] border-slate-800 bg-black shadow-2xl">
            {/* Telegram Sheet Native Header */}
            <div
              style={{ backgroundColor: themeColors.header_bg_color, color: themeColors.text_color }}
              className="flex items-center justify-between border-b border-white/10 px-4 py-3 text-xs"
            >
              <button
                onClick={() => {
                  if (backVisible) {
                    iframeRef.current?.contentWindow?.postMessage(
                      { type: 'ROAMLET_HOST_BACK_CLICKED' } satisfies EmulatorToMiniAppMessage,
                      '*'
                    );
                  } else {
                    setSheetOpen(false);
                  }
                }}
                style={{ color: themeColors.link_color }}
                className="font-semibold"
              >
                {backVisible ? '‹ Back' : 'Close'}
              </button>
              <div className="text-center">
                <div className="font-bold">Roamlet</div>
                <div className="text-[10px] opacity-60">
                  mini app {hapticPulse ? `· haptic(${hapticPulse})` : ''}
                </div>
              </div>
              <span className="text-[10px] opacity-60">v0.5</span>
            </div>

            {/* WebView Content */}
            {sheetOpen ? (
              <div className="relative flex flex-1 flex-col bg-slate-950">
                <iframe
                  ref={iframeRef}
                  src={MINIAPP_ORIGIN_URL}
                  title="Roamlet Mini App WebView"
                  style={{ height: `${viewportHeight}px` }}
                  className="w-full border-0 transition-all"
                />

                {mainButton.visible && (
                  <button
                    onClick={() =>
                      iframeRef.current?.contentWindow?.postMessage(
                        { type: 'ROAMLET_HOST_MAIN_BUTTON_CLICKED' } satisfies EmulatorToMiniAppMessage,
                        '*'
                      )
                    }
                    style={{
                      backgroundColor: themeColors.button_color,
                      color: themeColors.button_text_color,
                    }}
                    className="w-full py-3 text-xs font-bold"
                  >
                    {mainButton.text}
                  </button>
                )}

                {keyboardOpen && (
                  <div className="flex flex-1 items-center justify-center border-t border-slate-700 bg-slate-900 text-xs text-slate-400">
                    Simulated Mobile Keyboard (260px viewport reduction)
                  </div>
                )}

                {/* Native requestWriteAccess Modal */}
                {writeAccessPromptOpen && (
                  <div className="absolute inset-0 flex items-center justify-center bg-black/60 p-6">
                    <div className="w-full rounded-2xl bg-[#17212b] p-4 text-xs text-white shadow-xl">
                      <div className="text-sm font-bold">Allow RoamletBot to message you?</div>
                      <p className="mt-1 text-slate-300">
                        Simulates Telegram&apos;s native <code>requestWriteAccess()</code> prompt so
                        the bot can send itinerary &amp; settlement alerts to @{persona.username}.
                      </p>
                      <div className="mt-3 flex justify-end gap-2">
                        <button
                          onClick={() => resolveWriteAccess(false)}
                          className="rounded-lg bg-white/10 px-3 py-1.5"
                        >
                          Decline
                        </button>
                        <button
                          onClick={() => resolveWriteAccess(true)}
                          className="rounded-lg bg-sky-500 px-3 py-1.5 font-semibold text-slate-950"
                        >
                          Allow
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-[#0e1621] p-6 text-center text-xs text-slate-400">
                <p>Mini App sheet closed.</p>
                <button
                  onClick={() => setSheetOpen(true)}
                  className="rounded-xl bg-sky-500 px-4 py-2 font-semibold text-slate-950"
                >
                  Reopen Roamlet Mini App
                </button>
              </div>
            )}
          </div>

          <div className="mt-2 w-[390px] truncate rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 font-mono text-[10px] text-slate-400">
            initData HMAC: {signedInitData.slice(0, 68)}...
          </div>
        </section>
      </div>
    </div>
  );
};
