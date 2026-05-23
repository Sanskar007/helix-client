import { useState } from 'react';
import { Brain, Send, Loader2, ChevronDown } from 'lucide-react';
import type { AIProvider } from '../../store/chatStore';
import { useSettingsStore } from '../../store/settingsStore';

interface FloatingInputTrayProps {
  onSend: (prompt: string, provider: AIProvider, model: string) => void;
  isStreaming: boolean;
}

// Canonical model IDs as used by each provider's API
const PROVIDER_MODELS: Record<AIProvider, { label: string; models: { id: string; label: string }[] }> = {
  'google-web': {
    label: 'Gemini Web (No API key!)',
    models: [
      { id: 'auto', label: 'Auto (Latest Gemini)' },
    ],
  },
  'anthropic-web': {
    label: 'Claude.ai Web (No API key!)',
    models: [
      { id: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet' },
      { id: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku' },
      { id: 'claude-3-opus-20240229', label: 'Claude 3 Opus' },
    ],
  },
  anthropic: {
    label: 'Claude API (Anthropic)',
    models: [
      { id: 'claude-opus-4-5', label: 'Claude Opus 4.5' },
      { id: 'claude-sonnet-4-5', label: 'Claude Sonnet 4.5' },
      { id: 'claude-3-5-sonnet-20241022', label: 'Claude 3.5 Sonnet' },
      { id: 'claude-3-5-haiku-20241022', label: 'Claude 3.5 Haiku' },
      { id: 'claude-3-opus-20240229', label: 'Claude 3 Opus' },
    ],
  },
  google: {
    label: 'Gemini API (Google - Free)',
    models: [
      { id: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
      // { id: 'gemini-2.0-flash', label: 'Gemini 2.0 Flash' },
      { id: 'gemini-1.5-flash', label: 'Gemini 1.5 Flash' },
      { id: 'gemini-1.5-pro', label: 'Gemini 1.5 Pro' },
      { id: 'gemini-2.0-flash-lite-preview-02-05', label: 'Gemini 2.0 Flash Lite' },
    ],
  },
  openai: {
    label: 'GPT API (OpenAI)',
    models: [
      { id: 'gpt-4o', label: 'GPT-4o' },
      { id: 'gpt-4o-mini', label: 'GPT-4o Mini' },
      { id: 'o3', label: 'o3' },
      { id: 'o4-mini', label: 'o4 Mini' },
    ],
  },
  ollama: {
    label: 'Ollama (Local)',
    models: [
      { id: 'llama3', label: 'Llama 3' },
      { id: 'llama3.1', label: 'Llama 3.1' },
      { id: 'mistral', label: 'Mistral' },
      { id: 'deepseek-r1', label: 'DeepSeek R1' },
      { id: 'phi4', label: 'Phi-4' },
    ],
  },
};

const PROVIDER_COLORS: Record<AIProvider, string> = {
  'google-web': 'text-sky-400 font-extrabold',
  'anthropic-web': 'text-amber-400 font-extrabold',
  anthropic: 'text-orange-400',
  google: 'text-blue-400',
  openai: 'text-green-400',
  ollama: 'text-purple-400',
};

export function FloatingInputTray({ onSend, isStreaming }: FloatingInputTrayProps) {
  const [prompt, setPrompt] = useState('');
  const [provider, setProvider] = useState<AIProvider>('google');
  const [model, setModel] = useState('gemini-2.5-flash');
  const windowTheme = useSettingsStore((state) => state.windowTheme);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || isStreaming) return;
    onSend(prompt, provider, model);
    setPrompt('');
  };

  const handleProviderChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value as AIProvider;
    setProvider(val);
    // Default to first model for provider
    setModel(PROVIDER_MODELS[val].models[0].id);
  };

  const currentModels = PROVIDER_MODELS[provider].models;
  const colorClass = PROVIDER_COLORS[provider];

  // Dynamic background based on window theme
  const trayBgClass = windowTheme === 'none'
    ? 'bg-slate-900/95 border-slate-700/50'
    : 'bg-slate-900/40 backdrop-blur-xl border-slate-700/30';

  return (
      <div className={`p-4`}>
        <div className={`${trayBgClass} border rounded-lg shadow-2xl overflow-hidden`}>
          {/* Engine Selector Bar */}
          <div className="flex items-center gap-3 px-4 py-2.5 border-b border-slate-800/60">
            <Brain size={13} className="text-emerald-500 flex-shrink-0" />
            <span className="text-[11px] text-slate-500 uppercase tracking-widest flex-shrink-0">Engine</span>

            {/* Provider */}
            <div className="relative flex-shrink-0">
              <select
                  className={`appearance-none bg-transparent border-none text-xs font-semibold ${colorClass} outline-none cursor-pointer pr-4`}
                  value={provider}
                  onChange={handleProviderChange}
                  disabled={isStreaming}
              >
                {(Object.keys(PROVIDER_MODELS) as AIProvider[]).map((p) => (
                    <option key={p} value={p} className="bg-slate-900 text-slate-200">
                      {PROVIDER_MODELS[p].label}
                    </option>
                ))}
              </select>
              <ChevronDown size={10} className={`absolute right-0 top-1/2 -translate-y-1/2 ${colorClass} pointer-events-none`} />
            </div>

            <span className="text-slate-700">·</span>

            {/* Model */}
            <div className="relative flex-shrink-0">
              <select
                  className="appearance-none bg-transparent border-none text-xs text-slate-400 outline-none cursor-pointer pr-4"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  disabled={isStreaming}
              >
                {currentModels.map((m) => (
                    <option key={m.id} value={m.id} className="bg-slate-900 text-slate-200">
                      {m.label}
                    </option>
                ))}
              </select>
              <ChevronDown size={10} className="absolute right-0 top-1/2 -translate-y-1/2 text-slate-600 pointer-events-none" />
            </div>
          </div>

          {/* Input Area */}
          <form onSubmit={handleSubmit} className="flex items-end gap-2 p-3">
        <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Branch off a new thought... (Shift+Enter for newline)"
            className="w-full bg-transparent border-none text-slate-200 outline-none resize-none p-2 text-sm min-h-[44px] max-h-[200px] placeholder-slate-600"
            rows={1}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSubmit(e);
              }
            }}
        />
            <button
                type="submit"
                disabled={!prompt.trim() || isStreaming}
                className="flex-shrink-0 p-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white disabled:opacity-40 disabled:cursor-not-allowed transition-all hover:shadow-[0_0_12px_rgba(16,185,129,0.4)]"
            >
              {isStreaming ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            </button>
          </form>
        </div>
      </div>
  );
}
