import { create } from 'zustand';

export type MessageRole = 'user' | 'assistant' | 'system';
export type AIProvider = 'anthropic' | 'google' | 'openai' | 'ollama' | 'anthropic-web' | 'google-web';

export interface ChatNode {
  id: string;
  parentId: string | null;
  prompt: string;
  response: string;
  provider: AIProvider;
  model: string;
  timestamp: number;
  isCollapsed: boolean;
  metadata?: {
    tokenCount?: number;
    executionTimeMs?: number;
    attachedNotes?: string;
  };
}

export interface ConversationTree {
  id: string;
  title: string;
  rootNodeId: string;
  activeNodeId: string;
  nodes: Record<string, ChatNode>;
}

export interface GenericPayloadMessage {
  role: string;
  content?: string;
  parts?: { text: string }[];
}

export function flattenActivePath(tree: ConversationTree, leafNodeId: string): ChatNode[] {
  const linearHistory: ChatNode[] = [];
  let currentTargetId: string | null = leafNodeId;

  while (currentTargetId !== null) {
    const node: ChatNode | undefined = tree.nodes[currentTargetId];
    if (!node) break;
    
    linearHistory.unshift(node);
    currentTargetId = node.parentId;
  }
  
  return linearHistory;
}

export function compileProviderPayload(history: ChatNode[], targetProvider: AIProvider): GenericPayloadMessage[] {
  const payload: GenericPayloadMessage[] = [];
  
  for (const node of history) {
    // Add user query
    if (targetProvider === 'google') {
      payload.push({
        role: 'user',
        parts: [{ text: node.prompt }]
      });
    } else {
      payload.push({
        role: 'user',
        content: node.prompt
      });
    }
    
    // Add model response (if generated/not empty)
    if (node.response) {
      if (targetProvider === 'google') {
        payload.push({
          role: 'model',
          parts: [{ text: node.response }]
        });
      } else if (targetProvider === 'anthropic' || targetProvider === 'anthropic-web') {
        payload.push({
          role: 'assistant',
          content: node.response
        });
      } else {
        payload.push({
          role: 'assistant',
          content: node.response
        });
      }
    }
  }
  
  return payload;
}

interface ChatStore extends ConversationTree {
  addNode: (node: Omit<ChatNode, 'id' | 'timestamp' | 'isCollapsed'>) => string;
  setActiveNode: (nodeId: string) => void;
  updateNodeResponse: (nodeId: string, response: string) => void;
  deleteNode: (nodeId: string) => void;
  clearWorkspace: () => void;
  updateNodeNotes: (nodeId: string, notes: string) => void;
}

const getDescendantIds = (nodes: Record<string, ChatNode>, rootId: string): Set<string> => {
  const descendants = new Set<string>();
  const queue = [rootId];
  while (queue.length > 0) {
    const currentId = queue.shift()!;
    descendants.add(currentId);
    for (const node of Object.values(nodes)) {
      if (node.parentId === currentId) {
        queue.push(node.id);
      }
    }
  }
  return descendants;
};

export const useChatStore = create<ChatStore>((set) => ({
  id: 'default-tree',
  title: 'New Workspace',
  rootNodeId: '',
  activeNodeId: '',
  nodes: {},
  
  addNode: (nodeData) => {
    const id = Math.random().toString(36).substring(2, 15);
    const newNode: ChatNode = {
      ...nodeData,
      id,
      timestamp: Date.now(),
      isCollapsed: false,
    };
    
    set((state) => {
      const isFirstNode = Object.keys(state.nodes).length === 0;
      return {
        nodes: { ...state.nodes, [id]: newNode },
        activeNodeId: id,
        rootNodeId: isFirstNode ? id : state.rootNodeId,
      };
    });
    
    return id;
  },
  
  setActiveNode: (nodeId) => set({ activeNodeId: nodeId }),
  
  updateNodeResponse: (nodeId, response) => set((state) => {
    const node = state.nodes[nodeId];
    if (!node) return state;
    return {
      nodes: {
        ...state.nodes,
        [nodeId]: { ...node, response }
      }
    };
  }),

  deleteNode: (nodeId) => set((state) => {
    const descendants = getDescendantIds(state.nodes, nodeId);
    const updatedNodes = { ...state.nodes };
    descendants.forEach(id => {
      delete updatedNodes[id];
    });

    let newActiveNodeId = state.activeNodeId;
    if (descendants.has(state.activeNodeId)) {
      const parentId = state.nodes[nodeId]?.parentId || null;
      if (parentId && updatedNodes[parentId]) {
        newActiveNodeId = parentId;
      } else {
        const remainingIds = Object.keys(updatedNodes);
        newActiveNodeId = remainingIds.length > 0 ? remainingIds[0] : '';
      }
    }

    let newRootNodeId = state.rootNodeId;
    if (descendants.has(state.rootNodeId)) {
      const remainingNodes = Object.values(updatedNodes);
      const newRoot = remainingNodes.find(n => n.parentId === null);
      newRootNodeId = newRoot ? newRoot.id : '';
    }

    return {
      nodes: updatedNodes,
      activeNodeId: newActiveNodeId,
      rootNodeId: newRootNodeId,
    };
  }),

  clearWorkspace: () => set({
    nodes: {},
    activeNodeId: '',
    rootNodeId: '',
    title: 'New Workspace'
  }),

  updateNodeNotes: (nodeId, notes) => set((state) => {
    const node = state.nodes[nodeId];
    if (!node) return state;
    return {
      nodes: {
        ...state.nodes,
        [nodeId]: {
          ...node,
          metadata: {
            ...node.metadata,
            attachedNotes: notes
          }
        }
      }
    };
  })
}));
