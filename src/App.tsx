import { useState, useEffect } from 'react';
import { GraphCanvas } from './components/GraphCanvas/GraphCanvas';
import { WorkspacePanel } from './components/Workspace/WorkspacePanel';
import { SettingsPanel } from './components/Settings/SettingsPanel';
import { Settings, GitBranch, Minus, X, Plus, Layout, MessageSquare } from 'lucide-react';
import { useSettingsStore } from './store/settingsStore';
import { useChatStore } from './store/chatStore';

type View = 'workspace' | 'settings';

const isElectron = typeof window !== 'undefined' && window.electron !== undefined;

function App() {
  const [view, setView] = useState<View>('workspace');
  const [isMaximized, setIsMaximized] = useState(false);
  const [graphWidth, setGraphWidth] = useState(40); // Percentage width of graph canvas
  const [showNewChatConfirm, setShowNewChatConfirm] = useState(false);

  // Dedicated explicit states to fix the toggle visibility bugs
  const [isGraphVisible, setIsGraphVisible] = useState(true);
  const [isChatVisible, setIsChatVisible] = useState(true);

  const windowTheme = useSettingsStore((state) => state.windowTheme);
  const clearWorkspace = useChatStore((state) => state.clearWorkspace);
  const chatNodes = useChatStore((state) => state.nodes);

  // Auto-reset new chat confirmation after 4 seconds
  useEffect(() => {
    if (!showNewChatConfirm) return;
    const timer = setTimeout(() => setShowNewChatConfirm(false), 4000);
    return () => clearTimeout(timer);
  }, [showNewChatConfirm]);

  // Sync window material theme with Electron main process
  useEffect(() => {
    if (window.electron && typeof window.electron.applyTheme === 'function') {
      window.electron.applyTheme(windowTheme);
    }
  }, [windowTheme]);

  useEffect(() => {
    if (!window.electron) return;

    // Fetch initial state
    window.electron.isMaximized().then(setIsMaximized);

    // Subscribe to window maximize/unmaximize changes
    return window.electron.onMaximizedChange(setIsMaximized);
  }, []);

  const handleMinimize = () => {
    window.electron?.minimize();
  };

  const handleMaximize = () => {
    window.electron?.maximize();
  };

  const handleClose = () => {
    window.electron?.close();
  };

  const handleNewChat = () => {
    const nodeCount = Object.keys(chatNodes).length;
    if (nodeCount === 0) {
      clearWorkspace();
    } else {
      setShowNewChatConfirm(true);
    }
  };

  const toggleGraph = () => {
    if (isGraphVisible) {
      setIsGraphVisible(false);
      if (!isChatVisible) setIsChatVisible(true);
    } else {
      setIsGraphVisible(true);
    }
  };

  const toggleChat = () => {
    if (isChatVisible) {
      setIsChatVisible(false);
      if (!isGraphVisible) setIsGraphVisible(true);
    } else {
      setIsChatVisible(true);
    }
  };

  // Draggable splitter handle logic
  const handleMouseDown = (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startWidth = graphWidth;
    const containerWidth = window.innerWidth || 1;

    const handleMouseMove = (moveEvent: MouseEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaPercent = (deltaX / containerWidth) * 100;
      const newPercent = Math.max(15, Math.min(85, startWidth + deltaPercent));
      setGraphWidth(newPercent);
    };

    const handleMouseUp = () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);
  };

  const showSplitter = isGraphVisible && isChatVisible;

  // Window is rounded when restored; square when maximized to prevent corner leaks
  const roundedClass = isMaximized ? 'rounded-none border-none' : 'rounded-lg border border-slate-800/40';

  // Changed to fixed inset-0 positioning to stop layout overflow bleed
  const wrapperClass = `fixed inset-0 flex flex-col overflow-hidden transition-all duration-300 ${roundedClass} ${windowTheme === 'none'
      ? 'bg-slate-950 text-slate-200'
      : 'bg-transparent text-slate-200'
  }`;

  return (
      <div className={wrapperClass}>
        {/* Top Bar */}
        <div
            className={`h-10 flex items-center justify-between pl-4 border-b border-slate-800/60 bg-slate-900/40 backdrop-blur-md flex-shrink-0 z-50 ${isElectron ? 'pr-0' : 'pr-4'}`}
            style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}
        >
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
            <span className="text-xs font-bold tracking-widest uppercase text-slate-300">Helix Client</span>
            <span className="text-[10px] text-slate-600 ml-1">Non-Linear AI Workspace</span>
          </div>

          <div className="flex items-center gap-3" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
            <div className="flex items-center gap-1.5 border-r border-slate-800/60 pr-2">
              {showNewChatConfirm ? (
                  <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700/50 rounded-lg px-2 py-0.5 animate-[slideIn_0.15s_ease-out]">
                    <span className="text-[10px] text-amber-400 font-semibold select-none">Clear Canvas?</span>
                    <button
                        onClick={() => {
                          clearWorkspace();
                          setShowNewChatConfirm(false);
                        }}
                        className="px-2 py-0.5 rounded text-[10px] bg-rose-600 hover:bg-rose-500 text-white font-bold cursor-pointer transition-colors"
                    >
                      Yes
                    </button>
                    <button
                        onClick={() => setShowNewChatConfirm(false)}
                        className="px-2 py-0.5 rounded text-[10px] bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer transition-colors"
                    >
                      No
                    </button>
                  </div>
              ) : (
                  <button
                      onClick={handleNewChat}
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium text-emerald-400 hover:text-emerald-300 hover:bg-emerald-500/10 transition-all cursor-pointer border border-emerald-500/25 bg-emerald-500/5"
                      title="Start a new chat canvas"
                  >
                    <Plus size={12} />
                    New Chat
                  </button>
              )}

              {view === 'workspace' && (
                  <>
                    <button
                        onClick={toggleGraph}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-all cursor-pointer ${!isGraphVisible ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-850' : 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                        }`}
                        title={isGraphVisible ? "Collapse Graph" : "Expand Graph"}
                    >
                      <Layout size={12} />
                      Graph
                    </button>
                    <button
                        onClick={toggleChat}
                        className={`flex items-center gap-1 px-2 py-1 rounded-lg text-xs transition-all cursor-pointer ${!isChatVisible ? 'text-slate-400 hover:text-slate-200 hover:bg-slate-850' : 'text-emerald-400 bg-emerald-500/10 border border-emerald-500/20'
                        }`}
                        title={isChatVisible ? "Collapse Chat" : "Expand Chat"}
                    >
                      <MessageSquare size={12} />
                      Chat
                    </button>
                  </>
              )}
            </div>

            <div className="flex items-center gap-1">
              <button
                  onClick={() => setView('workspace')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${view === 'workspace' ? 'bg-slate-700 text-slate-200' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50'}`}
              >
                <GitBranch size={12} />
                Workspace
              </button>
              <button
                  onClick={() => setView('settings')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs transition-all cursor-pointer ${view === 'settings' ? 'bg-slate-700 text-slate-200' : 'text-slate-500 hover:text-slate-300 hover:bg-slate-800/50'}`}
              >
                <Settings size={12} />
                Settings
              </button>
            </div>

            {isElectron && (
                <div className="flex items-center h-full border-l border-slate-800/60 pl-2">
                  <button
                      onClick={handleMinimize}
                      className="w-11 h-10 flex items-center justify-center hover:bg-slate-800/60 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                      title="Minimize"
                  >
                    <Minus size={14} />
                  </button>
                  <button
                      onClick={handleMaximize}
                      className="w-11 h-10 flex items-center justify-center hover:bg-slate-800/60 text-slate-400 hover:text-slate-200 transition-colors cursor-pointer"
                      title={isMaximized ? "Restore" : "Maximize"}
                  >
                    {isMaximized ? (
                        <svg className="w-3.5 h-3.5" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2">
                          <path d="M2.5 3.5V2.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H6.5" />
                          <rect x="1.5" y="3.5" width="5" height="5" rx="0.5" />
                        </svg>
                    ) : (
                        <svg className="w-3.5 h-3.5" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="1.2">
                          <rect x="2" y="2" width="6" height="6" rx="0.5" />
                        </svg>
                    )}
                  </button>
                  <button
                      onClick={handleClose}
                      className="w-11 h-10 flex items-center justify-center hover:bg-rose-600 hover:text-white text-slate-400 transition-colors cursor-pointer"
                      title="Close"
                  >
                    <X size={16} />
                  </button>
                </div>
            )}
          </div>
        </div>

        {/* Main Content Viewport - Fixed: Explicit bounding using box-border and direct uniform padding blocks */}
        <div className="flex-1 flex overflow-hidden p-4 gap-4 box-border min-h-0 min-w-0">
          {view === 'workspace' ? (
              <>
                {/* Left: Graph Canvas */}
                <div
                    style={{
                      width: isGraphVisible ? (isChatVisible ? `${graphWidth}%` : '100%') : '0%',
                      display: isGraphVisible ? 'block' : 'none'
                    }}
                    className={`h-full flex-shrink-0 min-w-0 overflow-hidden ${windowTheme === 'none' ? 'bg-slate-950/75 border-r border-slate-800/80' : 'bg-slate-950/5 backdrop-blur-md'}`}
                >
                  <GraphCanvas />
                </div>

                {/* Drag Handle splitter */}
                {showSplitter && (
                    <div
                        className={`group w-1 h-full cursor-col-resize transition-all z-40 flex-shrink-0 flex items-center justify-center border-l border-r border-slate-900/10 ${windowTheme === 'none'
                            ? 'bg-slate-950/40 hover:bg-slate-900/60'
                            : 'bg-transparent'
                        }`}
                        onMouseDown={handleMouseDown}
                    >
                      <div className="w-[3px] h-12 rounded-full bg-slate-600 group-hover:bg-emerald-500 group-hover:h-24 transition-all duration-300 shadow-[0_0_4px_rgba(0,0,0,0.3)] group-hover:shadow-[0_0_8px_rgba(16,185,129,0.8)]" />
                    </div>
                )}

                {/* Right: Chat Workspace - Fixed: added layout layer isolation container to force margins away from window margins */}
                <div
                    style={{
                      width: isChatVisible ? (isGraphVisible ? `${100 - graphWidth}%` : '100%') : '0%',
                      display: isChatVisible ? 'block' : 'none'
                    }}
                    className="h-full min-w-0 overflow-hidden pr-2"
                >
                  <WorkspacePanel />
                </div>
              </>
          ) : (
              <div className="flex-1 h-full min-w-0 overflow-hidden px-2">
                <SettingsPanel />
              </div>
          )}
        </div>
      </div>
  );
}

export default App;