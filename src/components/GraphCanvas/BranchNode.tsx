import { useState, useEffect } from 'react';
import { Handle, Position } from '@xyflow/react';
import { Trash2, StickyNote } from 'lucide-react';
import { useChatStore } from '../../store/chatStore';

export function BranchNode({ id }: { id: string, data: any }) {
  const node = useChatStore((state) => state.nodes[id]);
  const activeNodeId = useChatStore((state) => state.activeNodeId);
  const setActiveNode = useChatStore((state) => state.setActiveNode);
  const deleteNode = useChatStore((state) => state.deleteNode);

  const [showConfirm, setShowConfirm] = useState(false);

  // Auto-reset confirmation button after 3 seconds
  useEffect(() => {
    if (!showConfirm) return;
    const timer = setTimeout(() => setShowConfirm(false), 3000);
    return () => clearTimeout(timer);
  }, [showConfirm]);

  if (!node) return null;

  const isActive = activeNodeId === id;

  return (
    <div 
      onClick={() => {
        if (!showConfirm) {
          setActiveNode(id);
        }
      }}
      className={`
        w-64 rounded-xl p-3 backdrop-blur-md transition-all duration-300 cursor-pointer text-left
        ${isActive ? 
          'border-2 border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.3)] bg-slate-950/50' : 
          'border border-slate-700/50 bg-slate-950/70 hover:border-slate-500'}
      `}
    >
      <Handle type="target" position={Position.Top} className="!bg-slate-500" />
      
      <div className="flex items-center justify-between mb-2">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            {node.provider === 'anthropic-web' ? 'Claude Web' : node.provider.toUpperCase()}
          </span>
          {node.metadata?.attachedNotes && (
            <span title="Has attached notes" className="flex items-center">
              <StickyNote size={11} className="text-amber-400/90 fill-amber-400/20" />
            </span>
          )}
        </div>
        
        <div className="flex items-center gap-1 nodrag">
          {showConfirm ? (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                deleteNode(id);
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="nodrag text-[10px] bg-rose-600 hover:bg-rose-500 text-white px-2 py-0.5 rounded font-semibold transition-colors cursor-pointer"
              title="Confirm Delete"
            >
              Delete?
            </button>
          ) : (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setShowConfirm(true);
              }}
              onMouseDown={(e) => e.stopPropagation()}
              className="nodrag text-slate-500 hover:text-red-400 transition-colors p-1 rounded hover:bg-red-500/10 cursor-pointer"
              title="Delete turn & branch"
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>
      
      <div className="text-xs text-slate-200 font-semibold line-clamp-2 mb-1">
        {node.prompt}
      </div>
      
      {node.response ? (
        <div className="text-[11px] text-slate-400 line-clamp-2 italic border-t border-slate-800/60 pt-1.5 mt-1.5">
          {node.response.replace(/[#*`]/g, '')}
        </div>
      ) : (
        <div className="text-[11px] text-slate-500 animate-pulse italic border-t border-slate-800/60 pt-1.5 mt-1.5">
          Generating...
        </div>
      )}

      <Handle type="source" position={Position.Bottom} className="!bg-slate-500" />
    </div>
  );
}
