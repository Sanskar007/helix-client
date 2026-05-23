import {useCallback, useEffect} from 'react';
import {
    ReactFlow,
    Controls,
    Background,
    useNodesState,
    useEdgesState,
    addEdge,
    BackgroundVariant,
    ReactFlowProvider,
    useReactFlow,
} from '@xyflow/react';
import type {Connection, Edge, Node} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import {useChatStore} from '../../store/chatStore';
import {BranchNode} from './BranchNode';
import {useSettingsStore} from '../../store/settingsStore';

const nodeTypes = {
    branch: BranchNode,
};

function FlowCanvasInner() {
    const storeNodes = useChatStore((state) => state.nodes);
    const activeNodeId = useChatStore((state) => state.activeNodeId);
    const windowTheme = useSettingsStore((state) => state.windowTheme);

    const [nodes, setNodes, onNodesChange] = useNodesState<Node>([]);
    const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
    const {fitView} = useReactFlow();

    useEffect(() => {
        const newNodes: Node[] = [];
        const newEdges: Edge[] = [];
        const processed = new Set<string>();

        // Tracks the absolute right-most X boundary used so far for every depth level
        const nextXForDepth = new Map<number, number>();
        const HORIZONTAL_GAP = 360; // Safe distance between nodes side-by-side
        const VERTICAL_GAP = 220;   // Distance between parent and child layers

        const calculatePosition = (nodeId: string, depth: number = 0, preferredX: number = 0) => {
            if (processed.has(nodeId)) return;
            processed.add(nodeId);

            const node = storeNodes[nodeId];
            if (!node) return;

            // COLLISION RESOLVER: Check if the preferred position overlaps with an existing node on this plane
            let finalX = preferredX;
            const currentMaxX = nextXForDepth.get(depth);

            if (currentMaxX !== undefined && finalX < currentMaxX + HORIZONTAL_GAP) {
                finalX = currentMaxX + HORIZONTAL_GAP;
            }

            // Update the rightmost registry boundary for this layer
            nextXForDepth.set(depth, finalX);

            // Append clean node structure
            newNodes.push({
                id: node.id,
                type: 'branch',
                position: {x: finalX, y: 100 + depth * VERTICAL_GAP},
                data: {id: node.id},
            });

            // Find children and sort them to keep layout paths consistent
            const children = Object.values(storeNodes)
                .filter(n => n.parentId === nodeId)
                .sort((a, b) => a.id.localeCompare(b.id));

            children.forEach((child, index) => {
                // Link structural edge
                newEdges.push({
                    id: `e-${nodeId}-${child.id}`,
                    source: nodeId,
                    target: child.id,
                    animated: activeNodeId === child.id || activeNodeId === nodeId,
                    style: {stroke: activeNodeId === child.id ? '#10b981' : '#334155', strokeWidth: 2},
                });

                // Compute the child's natural centered offset relative to the parent's fixed final position
                const centerOffset = (index - (children.length - 1) / 2) * HORIZONTAL_GAP;
                calculatePosition(child.id, depth + 1, finalX + centerOffset);
            });
        };

        // Find and map multi-root branches smoothly from left to right
        const roots = Object.values(storeNodes)
            .filter(n => n.parentId === null)
            .sort((a, b) => a.id.localeCompare(b.id));

        roots.forEach((root, i) => {
            const baseStartingX = i * HORIZONTAL_GAP * 2;
            calculatePosition(root.id, 0, baseStartingX);
        });

        setNodes(newNodes);
        setEdges(newEdges);

        requestAnimationFrame(() => {
            fitView({duration: 300, maxZoom: 1});
        });
    }, [storeNodes, activeNodeId, setNodes, setEdges, fitView]);

    const onConnect = useCallback(
        (params: Connection | Edge) => setEdges((eds) => addEdge(params, eds)),
        [setEdges]
    );

    return (
        /* ─── FIXED: Restored border and rounded-2xl so canvas mimics the Workspace Panel styling ─── */
        <div
            className={`w-full h-full rounded-lg border border-slate-800/20 overflow-hidden transition-all duration-300 ${
                windowTheme === 'none'
                    ? 'bg-slate-950/20'
                    : 'bg-slate-950/5 backdrop-blur-md'
            }`}
        >
            <ReactFlow
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onConnect={onConnect}
                nodeTypes={nodeTypes}
                fitView
                fitViewOptions={{maxZoom: 1, padding: 0.2}}
                proOptions={{hideAttribution: true}}
            >
                <Background variant={BackgroundVariant.Dots} gap={24} size={1} color="#334155"/>
                <Controls/>
            </ReactFlow>
        </div>
    );
}

// Main Wrapper supplying Context
export function GraphCanvas() {
    return (
        <ReactFlowProvider>
            <FlowCanvasInner/>
        </ReactFlowProvider>
    );
}