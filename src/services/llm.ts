import { flattenActivePath, compileProviderPayload, useChatStore } from '../store/chatStore';
import type { AIProvider } from '../store/chatStore';
import { useSettingsStore } from '../store/settingsStore';

const isElectron = typeof window !== 'undefined' && window.navigator.userAgent?.includes('Electron');

function getApiUrl(path: string): string {
  if (isElectron) {
    if (path.startsWith('/api/claude')) {
      return path.replace(/^\/api\/claude/, 'https://claude.ai/api');
    }
    if (path.startsWith('/api/anthropic-api')) {
      return path.replace(/^\/api\/anthropic-api/, 'https://api.anthropic.com');
    }
    if (path.startsWith('/api/google')) {
      return path.replace(/^\/api\/google/, 'https://generativelanguage.googleapis.com');
    }
    if (path.startsWith('/api/openai')) {
      return path.replace(/^\/api\/openai/, 'https://api.openai.com');
    }
    if (path.startsWith('/api/gemini-web')) {
      return path.replace(/^\/api\/gemini-web/, 'https://gemini.google.com');
    }
  }
  return path;
}


export interface StreamCallbacks {
  onChunk: (text: string) => void;
  onFinish: (fullText: string) => void;
  onError: (error: Error) => void;
}

export class ProviderManager {
  private static instance: ProviderManager;
  private constructor() {}

  public static getInstance(): ProviderManager {
    if (!ProviderManager.instance) {
      ProviderManager.instance = new ProviderManager();
    }
    return ProviderManager.instance;
  }

  public async executeStream(
    activeNodeId: string,
    targetProvider: AIProvider,
    targetModel: string,
    callbacks: StreamCallbacks
  ) {
    try {
      const chatStore = useChatStore.getState();
      const { apiKeys, claudeSessionKey } = useSettingsStore.getState();

      const history = flattenActivePath(chatStore, activeNodeId);
      const payload = compileProviderPayload(history, targetProvider);

      switch (targetProvider) {
        case 'anthropic':
          if (!apiKeys.anthropic) throw new Error('Anthropic API key not set. Please go to Settings.');
          await this.streamAnthropic(payload, targetModel, apiKeys.anthropic, callbacks);
          break;
        case 'anthropic-web':
          if (!claudeSessionKey) throw new Error('Claude session key (cookie) not set. Please go to Settings.');
          await this.streamAnthropicWeb(history, targetModel, claudeSessionKey, callbacks);
          break;
        case 'google':
          if (!apiKeys.google) throw new Error('Google API key not set. Please go to Settings.');
          await this.streamGoogle(payload, targetModel, apiKeys.google, callbacks);
          break;
        case 'google-web': {
          const { geminiCookies } = useSettingsStore.getState();
          if (!geminiCookies) throw new Error('Gemini session cookie not set. Please go to Settings → Web Sessions.');
          await this.streamGoogleWeb(history, targetModel, geminiCookies, callbacks);
          break;
        }
        case 'openai':
          if (!apiKeys.openai) throw new Error('OpenAI API key not set. Please go to Settings.');
          await this.streamOpenAI(payload, targetModel, apiKeys.openai, callbacks);
          break;
        case 'ollama':
          await this.streamOllama(payload, targetModel, apiKeys.ollamaHost, callbacks);
          break;
        default:
          throw new Error(`Unsupported provider: ${targetProvider}`);
      }
    } catch (err) {
      callbacks.onError(err instanceof Error ? err : new Error(String(err)));
    }
  }

  // ─── Claude.ai Web Session (No API key needed!) ──────────────────────────
  private cachedOrgUuid: string | null = null;

  private async getClaudeOrgUuid(sessionKey: string): Promise<string> {
    if (this.cachedOrgUuid) return this.cachedOrgUuid;

    const response = await fetch(getApiUrl('/api/claude/organizations'), {
      method: 'GET',
      headers: {
        'x-session-key': sessionKey,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to get Claude organization. Your session key might be invalid or expired (HTTP ${response.status}).`);
    }

    const orgs = await response.json();
    if (!Array.isArray(orgs) || orgs.length === 0) {
      throw new Error('No Claude organization found for this account.');
    }

    this.cachedOrgUuid = orgs[0].uuid;
    return this.cachedOrgUuid!;
  }

  private async streamAnthropicWeb(
    history: any[],
    model: string,
    sessionKey: string,
    callbacks: StreamCallbacks
  ) {
    const orgUuid = await this.getClaudeOrgUuid(sessionKey);
    const conversationUuid = crypto.randomUUID();

    // Create conversation on Claude.ai
    const createResponse = await fetch(getApiUrl(`/api/claude/organizations/${orgUuid}/chat_conversations`), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-session-key': sessionKey,
      },
      body: JSON.stringify({
        uuid: conversationUuid,
        name: '',
      }),
    });

    if (!createResponse.ok) {
      throw new Error(`Failed to create conversation on Claude.ai. Status: ${createResponse.status}`);
    }

    // Format transcript for single-shot prompt
    let promptText = '';
    if (history.length > 1) {
      promptText += "Here is our conversation history so far:\n\n";
      for (let i = 0; i < history.length - 1; i++) {
        const node = history[i];
        promptText += `[User]: ${node.prompt}\n\n`;
        if (node.response) {
          promptText += `[Assistant]: ${node.response}\n\n`;
        }
      }
      promptText += "Please reply to my next message. Continue the conversation naturally based on the history above.\n\n";
    }
    promptText += history[history.length - 1].prompt;

    const completionResponse = await fetch(getApiUrl(`/api/claude/organizations/${orgUuid}/chat_conversations/${conversationUuid}/completion`), {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-session-key': sessionKey,
      },
      body: JSON.stringify({
        prompt: promptText,
        timezone: 'UTC',
        attachments: [],
        files: [],
        model: model,
      }),
    });

    if (!completionResponse.ok) {
      const errText = await completionResponse.text();
      throw new Error(`Claude Web Completion Error (HTTP ${completionResponse.status}): ${errText || completionResponse.statusText}`);
    }

    let fullText = '';
    const reader = completionResponse.body!.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (!data) continue;
          try {
            const json = JSON.parse(data);
            if (json.completion !== undefined) {
              fullText = json.completion;
              callbacks.onChunk(fullText);
            } else {
              const delta = json.delta || json.text || json.choices?.[0]?.delta?.content;
              if (delta) {
                fullText += delta;
                callbacks.onChunk(fullText);
              }
            }
          } catch { /* skip malformed chunks */ }
        }
      }
    }

    callbacks.onFinish(fullText);
  }

  // ─── Gemini.google.com Web Session (No API key needed!) ───────────────────
  private async streamGoogleWeb(
    history: any[],
    _model: string,
    cookies: string,
    callbacks: StreamCallbacks
  ) {
    const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

    // Step 1: Fetch root page to extract bl, f.sid, and at (SNlM0e) session params
    const getOptions = {
      method: 'GET',
      headers: {
        'Cookie': cookies,
        'User-Agent': userAgent,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      }
    };

    let html = '';
    if (window.electron?.fetchGemini) {
      const res = await window.electron.fetchGemini('https://gemini.google.com/', getOptions);
      if (!res.ok) throw new Error(`Gemini Web: Failed to load session (HTTP ${res.status}). Check your cookies in Settings.`);
      html = res.text;
    } else {
      const rootPage = await fetch('https://gemini.google.com/', {
        ...getOptions,
        headers: { ...getOptions.headers, 'x-gemini-cookies': cookies },
        credentials: 'omit',
      });
      if (!rootPage.ok) throw new Error(`Gemini Web: Failed to load session (HTTP ${rootPage.status}).`);
      html = await rootPage.text();
    }

    // Extract build label (bl)
    const blMatch = html.match(/boq_assistant-bard-web-server_[\d]+\.[\d]+_p[\d]+/) ||
                    html.match(/"cfb2h"\s*:\s*"([^"]+)"/) ;
    const bl = blMatch ? blMatch[0].replace(/^"cfb2h"\s*:\s*"/, '').replace(/"$/, '') : '';

    // Extract session ID (f.sid)
    const sidMatch = html.match(/"FdrFJe"\s*:\s*"(-?\d+)"/) ||
                     html.match(/,(\-?\d{15,}),/);
    const fsid = sidMatch ? (sidMatch[1] || sidMatch[0].replace(/,/g, '')) : '';

    // Extract XSRF token (at / SNlM0e)
    const atMatch = html.match(/"SNlM0e"\s*:\s*"([^"]+)"/) ||
                    html.match(/"at"\s*:\s*"([A-Za-z0-9_\-:]+)"/);
    const at = atMatch ? atMatch[1] : '';

    if (!at && !bl) {
      throw new Error('Gemini Web: Could not parse session data. Your cookies may be expired — refresh them from Settings.');
    }

    // Step 2: Build prompt text
    let promptText = '';
    if (history.length > 1) {
      for (let i = 0; i < history.length - 1; i++) {
        const n = history[i];
        promptText += `Human: ${n.prompt}\n\nAssistant: ${n.response || ''}\n\n`;
      }
    }
    promptText += history[history.length - 1].prompt;

    // Step 3: Build f.req
    const innerData = JSON.stringify([[promptText, 0, null, [], null, null, 0], ['en']]);
    const fReq = JSON.stringify([[['Assistant', innerData, null, 'generic']]]);
    let body = `f.req=${encodeURIComponent(fReq)}`;
    if (at) body += `&at=${encodeURIComponent(at)}`;

    // Step 4: Build StreamGenerate URL
    const params = new URLSearchParams({ hl: 'en-US', _reqid: String(Math.floor(Math.random() * 9000000 + 1000000)), rt: 'c' });
    if (bl) params.set('bl', bl);
    if (fsid) params.set('f.sid', fsid);
    const streamUrl = `https://gemini.google.com/_/BardChatUi/data/assistant.lamda.BardFrontendService/StreamGenerate?${params.toString()}`;

    const postOptions = {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded;charset=UTF-8',
        'Cookie': cookies,
        'User-Agent': userAgent,
      },
      body
    };

    let fullText = '';
    let buffer = '';

    const processChunk = (chunk: string) => {
      buffer += chunk;
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || trimmed === ')' || trimmed === ',') continue;
        const cleaned = trimmed.replace(/^[^\[]*/, '');
        if (!cleaned.startsWith('[')) continue;
        try {
          const parsed = JSON.parse(cleaned);
          const text = this.extractGeminiText(parsed);
          if (text && text.length > fullText.length) {
            fullText = text;
            callbacks.onChunk(fullText);
          }
        } catch { /* partial chunk */ }
      }
    };

    if (window.electron?.streamGemini) {
      await new Promise<void>((resolve, reject) => {
        const streamId = Math.random().toString(36).substring(7);
        window.electron!.streamGemini(streamId, streamUrl, postOptions, {
          onChunk: processChunk,
          onEnd: () => {
            callbacks.onFinish(fullText || '(No response received — cookies may have expired.)');
            resolve();
          },
          onError: (err) => {
            reject(new Error(`Gemini Web Error: ${err}`));
          }
        });
      });
    } else {
      const response = await fetch(streamUrl, {
        ...postOptions,
        headers: { ...postOptions.headers, 'x-gemini-cookies': cookies },
        credentials: 'omit',
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => response.statusText);
        throw new Error(`Gemini Web Error (HTTP ${response.status}): ${errText.slice(0, 200)}`);
      }

      const reader = response.body!.getReader();
      const decoder = new TextDecoder();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        processChunk(decoder.decode(value, { stream: true }));
      }
      callbacks.onFinish(fullText || '(No response received — cookies may have expired.)');
    }
  }

  private extractGeminiText(data: any): string | null {
    if (typeof data === 'string' && data.length > 5) return data;
    if (Array.isArray(data)) {
      let best: string | null = null;
      for (const item of data) {
        const r = this.extractGeminiText(item);
        if (r && (!best || r.length > best.length)) best = r;
      }
      return best;
    }
    return null;
  }


  // ─── Anthropic Claude ─────────────────────────────────────────────────────
  private async streamAnthropic(
    payload: any[],
    model: string,
    apiKey: string,
    callbacks: StreamCallbacks
  ) {
    const response = await fetch(getApiUrl('/api/anthropic-api/v1/messages'), {
      method: 'POST',
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
        'anthropic-dangerous-request-override': 'allow',
      },
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        stream: true,
        messages: payload,
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(`Anthropic Error: ${err?.error?.message || response.statusText}`);
    }

    let fullText = '';
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (data === '[DONE]') continue;
          try {
            const json = JSON.parse(data);
            if (json.type === 'content_block_delta' && json.delta?.type === 'text_delta') {
              fullText += json.delta.text;
              callbacks.onChunk(fullText);
            }
          } catch { /* skip malformed chunks */ }
        }
      }
    }

    callbacks.onFinish(fullText);
  }

  // ─── Google Gemini ────────────────────────────────────────────────────────
  private async streamGoogle(
    payload: any[],
    model: string,
    apiKey: string,
    callbacks: StreamCallbacks
  ) {
    // Pass the API key as a query parameter for robust authentication
    const endpoint = getApiUrl(`/api/google/v1beta/models/${model}:streamGenerateContent?key=${apiKey}&alt=sse`);

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-goog-api-key': apiKey, // Keep header as well for compatibility
      },
      body: JSON.stringify({
        contents: payload,
        generationConfig: { maxOutputTokens: 8192 },
      }),
    });

    if (!response.ok) {
      let errMsg = response.statusText;
      try {
        const err = await response.json();
        errMsg = err?.error?.message || errMsg;
      } catch {}
      throw new Error(`Google Error: ${errMsg}`);
    }

    let fullText = '';
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (!data || data === '[DONE]') continue;
          try {
            const json = JSON.parse(data);
            const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
            if (text) {
              fullText += text;
              callbacks.onChunk(fullText);
            }
          } catch { /* skip malformed SSE chunks */ }
        }
      }
    }

    callbacks.onFinish(fullText);
  }

  // ─── OpenAI ───────────────────────────────────────────────────────────────
  private async streamOpenAI(
    payload: any[],
    model: string,
    apiKey: string,
    callbacks: StreamCallbacks
  ) {
    const response = await fetch(getApiUrl('/api/openai/v1/chat/completions'), {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model,
        stream: true,
        messages: payload,
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(`OpenAI Error: ${err?.error?.message || response.statusText}`);
    }

    let fullText = '';
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n');

      for (const line of lines) {
        if (line.startsWith('data: ')) {
          const data = line.slice(6).trim();
          if (data === '[DONE]') continue;
          try {
            const json = JSON.parse(data);
            const delta = json?.choices?.[0]?.delta?.content;
            if (delta) {
              fullText += delta;
              callbacks.onChunk(fullText);
            }
          } catch { /* skip */ }
        }
      }
    }

    callbacks.onFinish(fullText);
  }

  // ─── Ollama (Local) ───────────────────────────────────────────────────────
  private async streamOllama(
    payload: any[],
    model: string,
    host: string,
    callbacks: StreamCallbacks
  ) {
    const response = await fetch(`${host}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model,
        messages: payload,
        stream: true,
      }),
    });

    if (!response.ok) {
      throw new Error(`Ollama Error: ${response.statusText}. Is Ollama running on ${host}?`);
    }

    let fullText = '';
    const reader = response.body!.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      const lines = chunk.split('\n').filter(Boolean);

      for (const line of lines) {
        try {
          const json = JSON.parse(line);
          const delta = json?.message?.content;
          if (delta) {
            fullText += delta;
            callbacks.onChunk(fullText);
          }
        } catch { /* skip */ }
      }
    }

    callbacks.onFinish(fullText);
  }
}

export const llmManager = ProviderManager.getInstance();
