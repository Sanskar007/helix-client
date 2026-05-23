import { useSettingsStore, type ApiKeys } from '../../store/settingsStore';
import { Key, Server, Globe, Cpu, Monitor, Code } from 'lucide-react';

interface ApiKeyFieldProps {
  label: string;
  providerKey: keyof ApiKeys;
  icon: React.ReactNode;
  placeholder: string;
  hint: string;
}

function ApiKeyField({ label, providerKey, icon, placeholder, hint }: ApiKeyFieldProps) {
  const { apiKeys, setApiKey } = useSettingsStore();
  const value = apiKeys[providerKey] || '';
  const hasKey = value.length > 0;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <span className="text-slate-400">{icon}</span>
        <label className="text-sm font-medium text-slate-300">{label}</label>
        {hasKey && (
          <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full ml-auto">
            ● Configured
          </span>
        )}
      </div>
      <input
        type="password"
        value={value}
        onChange={(e) => setApiKey(providerKey, e.target.value)}
        placeholder={placeholder}
        className="w-full bg-slate-900 border border-slate-700/60 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20 transition-all font-mono"
      />
      <p className="text-xs text-slate-600">{hint}</p>
    </div>
  );
}

export function SettingsPanel() {
  const {
    claudeSessionKey, setClaudeSessionKey,
    geminiCookies, setGeminiCookies,
    windowTheme, setWindowTheme,
    codeTheme, setCodeTheme
  } = useSettingsStore();

  const bgStyle = windowTheme === 'none'
    ? { background: 'linear-gradient(180deg, #0f172a 0%, #020617 100%)' }
    : { background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.35) 0%, rgba(2, 6, 23, 0.35) 100%)' };

  return (
    <div className="flex flex-col h-full rounded-2xl border border-slate-800/40 overflow-hidden" style={bgStyle}>
      <div className="h-14 flex items-center px-6 border-b border-slate-800/60 bg-slate-900/40 backdrop-blur-md flex-shrink-0">
        <h2 className="text-sm font-semibold text-slate-200">Settings</h2>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-8 space-y-8">
        {/* Desktop Aesthetics Section */}
        <div>
          <h3 className="text-xs uppercase tracking-widest font-semibold text-emerald-500 mb-4 flex items-center gap-2">
            <Monitor size={13} />
            Desktop Windows Aesthetics
          </h3>
          <div className="bg-slate-800/30 border border-slate-700/30 rounded-2xl p-6">
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-sm font-medium text-slate-300">Windows 11 Translucency Effect</label>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Applies native Windows 11 Mica or Acrylic backdrop materials. Requires running in the Electron desktop shell.
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'none', label: 'Solid Dark', desc: 'Default opaque theme' },
                  { id: 'mica', label: 'Mica', desc: 'Windows 11 Mica' },
                  { id: 'acrylic', label: 'Acrylic', desc: 'Windows 11 Acrylic' },
                ].map((themeOpt) => {
                  const isActive = windowTheme === themeOpt.id;
                  return (
                    <button
                      key={themeOpt.id}
                      type="button"
                      onClick={() => setWindowTheme(themeOpt.id as any)}
                      className={`flex flex-col items-start gap-1.5 p-4 rounded-xl border text-left cursor-pointer transition-all duration-200 ${isActive
                          ? 'bg-emerald-500/10 border-emerald-500 text-slate-200 shadow-[0_0_12px_rgba(16,185,129,0.15)]'
                          : 'bg-slate-900 border-slate-700/60 text-slate-400 hover:border-slate-500 hover:text-slate-300'
                        }`}
                    >
                      <span className={`text-xs font-bold ${isActive ? 'text-emerald-400' : 'text-slate-300'}`}>
                        {themeOpt.label}
                      </span>
                      <span className="text-[10px] text-slate-500 font-normal leading-tight">
                        {themeOpt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Code Highlighting Section */}
        <div>
          <h3 className="text-xs uppercase tracking-widest font-semibold text-cyan-500 mb-4 flex items-center gap-2">
            <Code size={13} />
            Code Highlighter Themes
          </h3>
          <div className="bg-slate-800/30 border border-slate-700/30 rounded-2xl p-6">
            <div className="flex flex-col gap-4">
              <div>
                <label className="text-sm font-medium text-slate-300">Syntax Style Configuration</label>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Applies color tokens to inline strings and code block rendering schemas across your active branches.
                </p>
              </div>

              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[
                  { id: 'oneDark', label: 'Atom One Dark', desc: 'Default dark aesthetic' },
                  { id: 'dracula', label: 'Dracula', desc: 'Vibrant pop layout' },
                  { id: 'vs', label: 'VS Code Light', desc: 'High contrast light' },
                  { id: 'nord', label: 'Nord Arctic', desc: 'Frosted blue hues' },
                  { id: 'github', label: 'GitHub Classic', desc: 'Traditional markup' },
                ].map((codeOpt) => {
                  const isActive = (codeTheme || 'oneDark') === codeOpt.id;
                  return (
                    <button
                      key={codeOpt.id}
                      type="button"
                      onClick={() => setCodeTheme(codeOpt.id as any)}
                      className={`flex flex-col items-start gap-1.5 p-4 rounded-xl border text-left cursor-pointer transition-all duration-200 ${isActive
                          ? 'bg-cyan-500/10 border-cyan-500 text-slate-200 shadow-[0_0_12px_rgba(6,182,212,0.15)]'
                          : 'bg-slate-900 border-slate-700/60 text-slate-400 hover:border-cyan-600 hover:text-slate-300'
                        }`}
                    >
                      <span className={`text-xs font-bold ${isActive ? 'text-cyan-400' : 'text-slate-300'}`}>
                        {codeOpt.label}
                      </span>
                      <span className="text-[10px] text-slate-500 font-normal leading-tight">
                        {codeOpt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Web Sessions Section */}
        <div>
          <h3 className="text-xs uppercase tracking-widest font-semibold text-amber-500 mb-4 flex items-center gap-2">
            <Globe size={13} />
            Web Sessions — Use your personal consumer accounts (No API cost/keys!)
          </h3>
          <div className="space-y-6 bg-slate-800/30 border border-slate-700/30 rounded-2xl p-6">
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="text-slate-400"><Key size={14} /></span>
                <label className="text-sm font-medium text-slate-300">Claude.ai Session Cookie</label>
                {claudeSessionKey && (
                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full ml-auto">
                    ● Authenticated
                  </span>
                )}
              </div>
              <input
                type="password"
                value={claudeSessionKey}
                onChange={(e) => setClaudeSessionKey(e.target.value)}
                placeholder="sessionKey=sk-ant-sid01-..."
                className="w-full bg-slate-900 border border-slate-700/60 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20 transition-all font-mono"
              />
              <div className="text-xs text-slate-500 space-y-1 mt-1 leading-relaxed">
                <p className="font-semibold text-slate-400">How to get your session key:</p>
                <ol className="list-decimal list-inside space-y-0.5 pl-1">
                  <li>Log into <a href="https://claude.ai" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">claude.ai</a> in your browser.</li>
                  <li>Press <kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-slate-300 border border-slate-700 text-[10px] font-mono">F12</kbd> (or right-click → Inspect) to open Developer Tools.</li>
                  <li>Go to the <span className="font-semibold">Application</span> tab (Chrome/Edge) or <span className="font-semibold">Storage</span> tab (Firefox).</li>
                  <li>Expand <span className="font-semibold">Cookies</span> and click on <code className="text-slate-300 font-mono">https://claude.ai</code>.</li>
                  <li>Find the cookie named <code className="text-amber-400 font-mono">sessionKey</code> and copy its entire value.</li>
                </ol>
              </div>
            </div>

            <div className="border-t border-slate-700/30 pt-6 flex flex-col gap-2">
              <div className="flex items-center gap-2">
                <span className="text-slate-400"><Globe size={14} /></span>
                <label className="text-sm font-medium text-slate-300">Gemini Web Session Cookie</label>
                {geminiCookies && (
                  <span className="text-[10px] text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full ml-auto">
                    ● Authenticated
                  </span>
                )}
              </div>
              <textarea
                value={geminiCookies}
                onChange={(e) => setGeminiCookies(e.target.value)}
                placeholder="Paste full cookie string: __Secure-1PSID=...; __Secure-1PSIDTS=...; ..."
                rows={3}
                className="w-full bg-slate-900 border border-slate-700/60 rounded-xl px-4 py-3 text-sm text-slate-200 placeholder-slate-600 outline-none focus:border-emerald-500/50 focus:ring-1 focus:ring-emerald-500/20 transition-all font-mono resize-none"
              />
              <div className="text-xs text-slate-500 space-y-1 mt-1 leading-relaxed">
                <p className="font-semibold text-slate-400">How to get your Gemini cookie:</p>
                <ol className="list-decimal list-inside space-y-0.5 pl-1">
                  <li>Log into <a href="https://gemini.google.com" target="_blank" rel="noreferrer" className="text-emerald-400 hover:underline">gemini.google.com</a> in your browser.</li>
                  <li>Press <kbd className="bg-slate-800 px-1.5 py-0.5 rounded text-slate-300 border border-slate-700 text-[10px] font-mono">F12</kbd> → go to the <span className="font-semibold">Network</span> tab.</li>
                  <li>Send any message in Gemini, then click any <code className="text-slate-300 font-mono">StreamGenerate</code> request in the list.</li>
                  <li>Under <span className="font-semibold">Request Headers</span>, copy the entire value of the <code className="text-amber-400 font-mono">cookie</code> header.</li>
                  <li>Paste it here — keep ALL cookies, especially <code className="text-amber-400 font-mono">__Secure-1PSID</code> and <code className="text-amber-400 font-mono">__Secure-1PSIDTS</code>.</li>
                </ol>
              </div>
            </div>
          </div>
        </div>

        {/* API Keys Section */}
        <div>
          <h3 className="text-xs uppercase tracking-widest font-semibold text-slate-500 mb-4">
            API Keys — Stored locally in your browser
          </h3>
          <div className="space-y-6 bg-slate-800/30 border border-slate-700/30 rounded-2xl p-6">
            <ApiKeyField label="Anthropic (Claude)" providerKey="anthropic" icon={<Key size={14} />} placeholder="sk-ant-api03-..." hint="Get your key at console.anthropic.com" />
            <div className="border-t border-slate-700/30" />
            <ApiKeyField label="Google (Gemini)" providerKey="google" icon={<Globe size={14} />} placeholder="AIzaSy..." hint="Get your key at aistudio.google.com/apikey (Free tier available!)" />
            <div className="border-t border-slate-700/30" />
            <ApiKeyField label="OpenAI (GPT)" providerKey="openai" icon={<Cpu size={14} />} placeholder="sk-proj-..." hint="Get your key at platform.openai.com/api-keys" />
            <div className="border-t border-slate-700/30" />
            <ApiKeyField label="Ollama Host" providerKey="ollamaHost" icon={<Server size={14} />} placeholder="http://localhost:11434" hint="Local Ollama server. No API key required — just run `ollama serve` locally." />
          </div>
        </div>

        <div className="bg-slate-800/20 border border-slate-700/20 rounded-xl p-4">
          <p className="text-xs text-slate-500 leading-relaxed">
            🔒 All API keys and sessions are saved locally in your browser's <code className="text-slate-400 font-mono">localStorage</code>. They are never transmitted to any third-party server — all API calls are made directly from your browser.
          </p>
        </div>
      </div>
    </div>
  );
}