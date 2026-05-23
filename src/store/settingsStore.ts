import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface ApiKeys {
    anthropic: string;
    google: string;
    openai: string;
    ollamaHost: string;
}

export type WindowTheme = 'none' | 'mica' | 'acrylic';
export type CodeThemeType = 'oneDark' | 'vs' | 'dracula' | 'nord' | 'github';

interface SettingsStore {
    apiKeys: ApiKeys;
    claudeSessionKey: string;
    geminiCookies: string;
    windowTheme: WindowTheme;
    codeTheme: CodeThemeType;
    setApiKey: (provider: keyof ApiKeys, key: string) => void;
    setClaudeSessionKey: (key: string) => void;
    setGeminiCookies: (cookies: string) => void;
    setWindowTheme: (theme: WindowTheme) => void;
    setCodeTheme: (theme: CodeThemeType) => void;
}

// ─── DELETED THE CONFUSING 'DECLARE GLOBAL' BLOCK FROM HERE ───

export const useSettingsStore = create<SettingsStore>()(
    persist(
        (set) => ({
            apiKeys: {
                anthropic: '',
                google: '',
                openai: '',
                ollamaHost: 'http://localhost:11434',
            },
            claudeSessionKey: '',
            geminiCookies: '',
            windowTheme: 'none',
            codeTheme: 'oneDark',
            setApiKey: (provider, key) =>
                set((state) => ({
                    apiKeys: { ...state.apiKeys, [provider]: key },
                })),
            setClaudeSessionKey: (key) =>
                set({ claudeSessionKey: key }),
            setGeminiCookies: (cookies) =>
                set({ geminiCookies: cookies }),
            setWindowTheme: (theme) => {
                set({ windowTheme: theme });
                // This will safely compile now because it will use the types from global.d.ts
                if (window.electron && typeof window.electron.applyTheme === 'function') {
                    window.electron.applyTheme(theme);
                }
            },
            setCodeTheme: (theme) => set({ codeTheme: theme }),
        }),
        { name: 'helix-settings' }
    )
);