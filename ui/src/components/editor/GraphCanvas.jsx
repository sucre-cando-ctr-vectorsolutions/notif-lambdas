import { useCallback, useMemo } from 'react'
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  applyNodeChanges,
  applyEdgeChanges,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'

import DecisionNode    from './nodes/DecisionNode'
import BranchNode      from './nodes/BranchNode'
import ContributingNode from './nodes/ContributingNode'

const NODE_TYPES = {
  decision:    DecisionNode,
  branch:      BranchNode,
  contributing: ContributingNode,
}

const EDGE_STYLE_DEFAULTS = {
  next: {
    style: { stroke: '#9ca3af', strokeWidth: 2 },
    markerEnd: { type: 'arrowclosed', color: '#9ca3af' },
  },
  onMatch: {
    style: { stroke: '#22c55e', strokeWidth: 2 },
    markerEnd: { type: 'arrowclosed', color: '#22c55e' },
    label: 'match',
    labelStyle: { fill: '#16a34a', fontSize: 11, fontWeight: 600 },
    labelBgStyle: { fill: '#f0fdf4' },
  },
  onNoMatch: {
    style: { stroke: '#f97316', strokeWidth: 2, strokeDasharray: '6 3' },
    markerEnd: { type: 'arrowclosed', color: '#f97316' },
    label: 'no match',
    labelStyle: { fill: '#ea580c', fontSize: 11, fontWeight: 600 },
    labelBgStyle: { fill: '#fff7ed' },
  },
}

export default function GraphCanvas({ nodes, edges, dispatch, onDrop }) {
  const nodeTypes = useMemo(() => NODE_TYPES, [])

  const onNodesChange = useCallback(
    changes => dispatch({ type: 'APPLY_NODE_CHANGES', changes }),
    [dispatch]
  )

  const onEdgesChange = useCallback(
    changes => dispatch({ type: 'APPLY_EDGE_CHANGES', changes }),
    [dispatch]
  )

  const onConnect = useCallback(connection => {
    const edgeType  = connection.sourceHandle || 'next'
    const styleDef  = EDGE_STYLE_DEFAULTS[edgeType] || EDGE_STYLE_DEFAULTS.next
    const newEdge   = {
      ...connection,
      id:   `e-${connection.source}-${edgeType}-${connection.target}`,
      type: 'smoothstep',
      data: { edgeType },
      ...styleDef,
    }
    dispatch({ type: 'ADD_EDGE', edge: newEdge })
  }, [dispatch])

  const onNodeClick = useCallback((_e, node) => {
    dispatch({ type: 'SET_SELECTION', nodeId: node.id, edgeId: null })
  }, [dispatch])

  const onEdgeClick = useCallback((_e, edge) => {
    dispatch({ type: 'SET_SELECTION', nodeId: null, edgeId: edge.id })
  }, [dispatch])

  const onPaneClick = useCallback(() => {
    dispatch({ type: 'SET_SELECTION', nodeId: null, edgeId: null })
  }, [dispatch])

  const onDragOver = useCallback(e => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  }, [])

  const handleDrop = useCallback(e => {
    e.preventDefault()
    const raw = e.dataTransfer.getData('application/x-node-type')
    if (!raw || !onDrop) return
    try {
      const def = JSON.parse(raw)
      onDrop(def, { x: e.clientX, y: e.clientY })
    } catch {}
  }, [onDrop])

  const onKeyDown = useCallback(e => {
    if ((e.key === 'Delete' || e.key === 'Backspace') && (e.target === document.body || e.target.tagName === 'DIV')) {
      dispatch({ type: 'DELETE_SELECTED' })
    }
  }, [dispatch])

  return (
    <div
      className="flex-1 relative"
      onKeyDown={onKeyDown}
      tabIndex={0}
      style={{ outline: 'none' }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        onNodeClick={onNodeClick}
        onEdgeClick={onEdgeClick}
        onPaneClick={onPaneClick}
        onDragOver={onDragOver}
        onDrop={handleDrop}
        fitView
        deleteKeyCode={null}
        multiSelectionKeyCode="Shift"
        selectionKeyCode="Shift"
      >
        <Background color="#e5e7eb" gap={20} />
        <Controls />
        <MiniMap
          nodeColor={node => {
            if (node.data?.nodeKind === 'contributing') return '#5eead4'
            if (node.type === 'branch') return '#a78bfa'
            return '#93c5fd'
          }}
          maskColor="rgba(0,0,0,0.05)"
        />
      </ReactFlow>

      {/* Contributing nodes region label */}
      <div
        className="absolute bottom-2 left-1/2 -translate-x-1/2 text-[10px] text-gray-300 pointer-events-none select-none"
        style={{ zIndex: 4 }}
      >
        Teal (dashed) = contributing nodes — evaluated independently
      </div>
    </div>
  )
}
