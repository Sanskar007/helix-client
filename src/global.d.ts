interface Window {
  electron?: {
    minimize: () => void;
    maximize: () => void;
    close: () => void;
    isMaximized: () => Promise<boolean>;
    applyTheme: (theme: 'none' | 'mica' | 'acrylic') => void;
    onMaximizedChange: (callback: (isMaximized: boolean) => void) => () => void;
    fetchGemini: (url: string, options?: any) => Promise<{ ok: boolean; status: number; statusText: string; headers: any; text: string; error?: string }>;
    streamGemini: (id: string, url: string, options: any, callbacks: { onChunk: (chunk: string) => void; onEnd: () => void; onError: (error: string) => void; }) => () => void;
  };
}
