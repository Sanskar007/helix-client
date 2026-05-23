import React, { useState, useRef, useEffect } from 'react';
import { useChatStore, flattenActivePath } from '../../store/chatStore';
import type { AIProvider } from '../../store/chatStore';
import { FloatingInputTray } from './FloatingInputTray';
import { llmManager } from '../../services/llm';
import { StickyNote, X, FileText } from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import { useSettingsStore, type CodeThemeType } from '../../store/settingsStore';

import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import {
    oneDark,
    vs,
    dracula,
    nord,
    ghcolors
} from 'react-syntax-highlighter/dist/esm/styles/prism';

const THEME_MAP: Record<CodeThemeType, Record<string, React.CSSProperties>> = {
    oneDark: oneDark,
    vs: vs,
    dracula: dracula,
    nord: nord,
    github: ghcolors,
};

function MarkdownMessage({ content }: { content: string }) {
    const codeThemeKey = useSettingsStore((state) => state.codeTheme) || 'oneDark';
    const currentTheme = THEME_MAP[codeThemeKey] || oneDark;

    return (
        <ReactMarkdown
            components={{
                h1: ({ children }) => <h1 className="text-base font-extrabold text-slate-100 mt-4 mb-2 border-b border-slate-800/80 pb-1">{children}</h1>,
                h2: ({ children }) => <h2 className="text-sm font-extrabold text-slate-200 mt-3.5 mb-1.5">{children}</h2>,
                h3: ({ children }) => <h3 className="text-xs font-bold text-slate-300 mt-2.5 mb-1">{children}</h3>,
                p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed text-slate-300 text-sm break-words">{children}</p>,
                ul: ({ children }) => <ul className="list-disc pl-5 mb-2.5 space-y-1 text-slate-300">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal pl-5 mb-2.5 space-y-1 text-slate-300">{children}</ol>,
                li: ({ children }) => <li className="text-sm leading-relaxed">{children}</li>,
                blockquote: ({ children }) => (
                    <blockquote className="border-l-4 border-emerald-500/50 pl-4 py-1 my-2 italic text-slate-400 bg-slate-900/50 rounded-r-lg">
                        {children}
                    </blockquote>
                ),
                code({ className, children }) {
                    const match = /language-(\w+)/.exec(className || '');
                    const inline = !match;

                    if (inline) {
                        return (
                            <SyntaxHighlighter
                                language="javascript" // Force the parser to load the theme token rules
                                style={currentTheme}
                                useInlineStyles={true}
                                PreTag="span" // Keeps it inline within <p> tags
                                codeTagProps={{
                                    style: {
                                        display: 'inline',
                                        color: 'inherit' // Forces it to use the theme token's text color map
                                    }
                                }}
                                customStyle={{
                                    display: 'inline',
                                    padding: '0.15rem 0.4rem',
                                    margin: '0 0.2rem',
                                    borderRadius: '0.375rem',
                                    borderWidth: '1px',
                                    borderColor: 'rgba(51, 65, 85, 0.4)',
                                    backgroundColor: 'rgba(20, 20, 40, 0.6)', // Your original panel backdrop layout fill
                                    fontSize: '0.75rem',
                                    fontFamily: 'monospace',
                                }}
                            >
                                {String(children)}
                            </SyntaxHighlighter>
                        );
                    }

                    const codeString = String(children).replace(/\n$/, '');
                    const lang = match ? match[1] : 'text';

                    return (
                        <div className="relative my-3 group/code w-full overflow-hidden rounded-lg border border-slate-700/60">
                            <div className="flex items-center justify-between bg-slate-800/90 px-4 py-1.5 border-b border-slate-700/60">
                                <span className="text-[10px] text-slate-400 font-mono uppercase tracking-widest">{lang}</span>
                                <button
                                    type="button"
                                    onClick={() => navigator.clipboard.writeText(codeString)}
                                    className="text-[10px] text-slate-400 hover:text-emerald-400 transition-colors cursor-pointer"
                                >
                                    Copy
                                </button>
                            </div>

                            <SyntaxHighlighter
                                language={lang}
                                style={currentTheme}
                                useInlineStyles={true}
                                codeTagProps={{ style: {} }}
                                customStyle={{
                                    margin: 0,
                                    background: 'rgba(15, 23, 42, 0.4)',
                                    fontSize: '0.85rem',
                                    padding: '1rem',
                                }}
                                wrapLongLines={true}
                            >
                                {codeString}
                            </SyntaxHighlighter>
                        </div>
                    );
                }
            }}
        >
            {content}
        </ReactMarkdown>
    );
}

function NotesDrawer({ nodeId, onClose }: { nodeId: string; onClose: () => void }) {
    const node = useChatStore((state) => state.nodes[nodeId]);
    const updateNodeNotes = useChatStore((state) => state.updateNodeNotes);
    const [localNotes, setLocalNotes] = useState('');
    const windowTheme = useSettingsStore((state) => state.windowTheme);

    useEffect(() => {
        if (node) {
            setLocalNotes(node.metadata?.attachedNotes || '');
        }
    }, [nodeId, node]);

    if (!node) return null;

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const val = e.target.value;
        setLocalNotes(val);
        updateNodeNotes(nodeId, val);
    };

    const drawerBgClass = windowTheme === 'none'
        ? 'bg-slate-900/95'
        : 'bg-slate-900/40 backdrop-blur-xl';

    return (
        <div className={`w-80 md:w-96 h-full flex flex-col border-l border-slate-800/80 z-30 transition-all duration-300 ${drawerBgClass}`}>
            <div className="h-14 flex items-center justify-between px-4 border-b border-slate-800/60 bg-slate-900/20">
                <div className="flex items-center gap-2">
                    <StickyNote size={14} className="text-amber-400" />
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-300">Turn Notes</span>
                </div>
                <button
                    type="button"
                    onClick={onClose}
                    className="text-slate-500 hover:text-slate-200 transition-colors p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
                >
                    <X size={14} />
                </button>
            </div>

            <div className="p-4 flex-shrink-0 border-b border-slate-800/40 bg-slate-900/10">
                <span className="text-[10px] text-slate-500 font-mono">Prompt Context</span>
                <p className="text-xs text-slate-400 line-clamp-2 italic font-medium mt-0.5">
                    "{node.prompt}"
                </p>
            </div>

            <div className="flex-1 flex flex-col p-4 gap-2">
                <textarea
                    value={localNotes}
                    onChange={handleChange}
                    placeholder="Jot down notes, markdown summaries, or ideas about this step..."
                    className="flex-grow bg-transparent border-none text-slate-200 text-sm outline-none resize-none placeholder-slate-600 leading-relaxed font-sans"
                    autoFocus
                />
            </div>

            <div className="px-4 py-2 bg-slate-900/40 border-t border-slate-800/40 flex items-center justify-between text-[10px] text-slate-500 font-mono">
                <span>{localNotes.length} characters</span>
                <span className="text-emerald-500/80 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 inline-block animate-pulse" />
                    Auto-saved
                </span>
            </div>
        </div>
    );
}

export function WorkspacePanel() {
    const store = useChatStore();
    const activePath = flattenActivePath(store, store.activeNodeId);
    const [isStreaming, setIsStreaming] = useState(false);
    const [notesNodeId, setNotesNodeId] = useState<string | null>(null);
    const scrollRef = useRef<HTMLDivElement>(null);
    const windowTheme = useSettingsStore((state) => state.windowTheme);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
        }
    }, [activePath]);

    const handleSendPrompt = async (prompt: string, provider: AIProvider, model: string) => {
        if (!prompt.trim() || isStreaming) return;

        const turnNodeId = store.addNode({
            parentId: store.activeNodeId || null,
            prompt: prompt,
            response: '',
            provider: provider,
            model: model,
        });

        setIsStreaming(true);

        await llmManager.executeStream(turnNodeId, provider, model, {
            onChunk: (text) => {
                store.updateNodeResponse(turnNodeId, text);
            },
            onFinish: (text) => {
                store.updateNodeResponse(turnNodeId, text);
                setIsStreaming(false);
            },
            onError: (err) => {
                store.updateNodeResponse(turnNodeId, `⚠️ **Error:** ${err.message}`);
                setIsStreaming(false);
            },
        });
    };

    const bgStyle = windowTheme === 'none'
        ? { background: 'linear-gradient(180deg, #0f172a 0%, #020617 100%)' }
        : { background: 'rgba(15, 23, 42, 0.2)' };

    const containerClass = 'flex flex-col h-full relative overflow-hidden transition-all duration-300 rounded-lg border border-slate-800/40';

    return (
        <div className={containerClass} style={bgStyle}>
            {/* Header */}
            <div className="h-10 flex items-center justify-between px-6 border-b border-slate-800/60 bg-slate-900/40 backdrop-blur-md flex-shrink-0 z-10">
                <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                    <h2 className="text-sm font-semibold text-slate-200">Active Path</h2>
                    <span className="text-xs text-slate-500 bg-slate-800/60 px-2 py-0.5 rounded-full">
                        {activePath.length} turns
                    </span>
                </div>

                {store.activeNodeId && (
                    <button
                        type="button"
                        onClick={() => setNotesNodeId(notesNodeId === store.activeNodeId ? null : store.activeNodeId)}
                        className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${notesNodeId === store.activeNodeId
                            ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                            : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50 border border-transparent'
                            }`}
                    >
                        <FileText size={13} />
                        Notes
                    </button>
                )}
            </div>

            {/* Main Content Area */}
            <div className="flex flex-1 overflow-hidden relative">
                {/* Left: Message Stream & Input */}
                <div className="flex-1 flex flex-col h-full relative overflow-hidden">
                    <div
                        ref={scrollRef}
                        className="flex-1 overflow-y-auto px-6 pt-6 space-y-6 pb-40"
                        style={{
                            maskImage: 'linear-gradient(to bottom, black 0%, black 88%, transparent 100%)',
                            WebkitMaskImage: 'linear-gradient(to bottom, black 0%, black 88%, transparent 100%)'
                        }}
                    >
                        {activePath.length === 0 ? (
                            <div className="flex items-center justify-center h-full text-slate-500 flex-col gap-4 select-none">
                                <div className="w-16 h-16 rounded-2xl bg-slate-800/50 border border-slate-700/50 flex items-center justify-center text-3xl">
                                    🌿
                                </div>
                                <div className="text-center">
                                    <p className="text-slate-400 font-medium">No active branch</p>
                                    <p className="text-slate-600 text-sm mt-1">Type a prompt below to start the first node</p>
                                </div>
                            </div>
                        ) : (
                            activePath.map((node) => (
                                <div key={node.id} className="space-y-4 border-b border-slate-800/45 pb-6 last:border-0 last:pb-0">
                                    {/* User Prompt (Right aligned) */}
                                    <div className="flex flex-col gap-1 items-end animate-fade-in">
                                        <div className="flex items-center gap-2 px-1">
                                            <span className="text-[10px] text-slate-500 font-mono uppercase tracking-wider">
                                                {node.provider} ({node.model})
                                            </span>
                                        </div>
                                        <div className="max-w-[85%] bg-slate-800 border border-slate-700/50 text-slate-200 rounded-2xl rounded-tr-sm px-4 py-2.5 text-sm whitespace-pre-wrap shadow-sm text-left">
                                            {node.prompt}
                                        </div>
                                    </div>

                                    {/* Assistant Response (Left aligned) */}
                                    <div className="flex flex-col gap-1 items-start">
                                        <div className="max-w-[90%] bg-slate-800/40 border border-slate-700/50 text-slate-300 rounded-2xl rounded-tl-sm px-4 py-3 w-full">
                                            {node.response ? (
                                                <MarkdownMessage content={node.response} />
                                            ) : (
                                                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono italic animate-pulse">
                                                    <span className="w-2 h-2 rounded-full bg-cyan-500 inline-block animate-ping" />
                                                    Streaming alternative branches...
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>

                    {/* Floating Input Tray stays docked relative to left screen stream */}
                    <FloatingInputTray onSend={handleSendPrompt} isStreaming={isStreaming} />
                </div>

                {/* Dynamic Notes side layout expansion block */}
                {notesNodeId && (
                    <NotesDrawer nodeId={notesNodeId} onClose={() => setNotesNodeId(null)} />
                )}
            </div>
        </div>
    );
}