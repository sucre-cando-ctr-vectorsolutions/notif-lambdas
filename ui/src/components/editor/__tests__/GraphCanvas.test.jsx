import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { ReactFlowProvider } from '@xyflow/react'
import GraphCanvas from '../GraphCanvas'

// Mock React Flow since it needs DOM measurements
vi.mock('@xyflow/react', async () => {
  const actual = await vi.importActual('@xyflow/react')
  return {
    ...actual,
    ReactFlow: (props) => {
      // Expose callbacks for testing
      return (
        <div data-testid="react-flow-wrapper"
          onClick={() => props.onPaneClick?.()}
          onDragOver={props.onDragOver}
          onDrop={props.onDrop}
        >
          {props.nodes?.map(n => (
            <div key={n.id} data-testid={`node-${n.id}`}
              onClick={(e) => props.onNodeClick?.(e, n)}
            >
              {n.id}
            </div>
          ))}
          {props.edges?.map(e => (
            <div key={e.id} data-testid={`edge-${e.id}`}
              onClick={(ev) => props.onEdgeClick?.(ev, e)}
            >
              {e.id}
            </div>
          ))}
          {props.children}
        </div>
      )
    },
    ReactFlowProvider: ({ children }) => <div>{children}</div>,
    Background: () => null,
    Controls: () => null,
    MiniMap: () => null,
    Handle: () => null,
  }
})

describe('GraphCanvas', () => {
  const nodes = [
    { id: 'A', type: 'decision', position: { x: 0, y: 0 }, data: { id: 'A', nodeKind: 'main' } },
    { id: 'B', type: 'decision', position: { x: 0, y: 100 }, data: { id: 'B', nodeKind: 'main' } },
  ]
  const edges = [
    { id: 'e-A-next-B', source: 'A', target: 'B', data: { edgeType: 'next' } },
  ]

  it('renders nodes', () => {
    render(
      <ReactFlowProvider>
        <GraphCanvas nodes={nodes} edges={edges} dispatch={vi.fn()} onDrop={vi.fn()} />
      </ReactFlowProvider>
    )
    expect(screen.getByTestId('node-A')).toBeInTheDocument()
    expect(screen.getByTestId('node-B')).toBeInTheDocument()
  })

  it('renders edges', () => {
    render(
      <ReactFlowProvider>
        <GraphCanvas nodes={nodes} edges={edges} dispatch={vi.fn()} onDrop={vi.fn()} />
      </ReactFlowProvider>
    )
    expect(screen.getByTestId('edge-e-A-next-B')).toBeInTheDocument()
  })

  it('dispatches SET_SELECTION on node click', () => {
    const dispatch = vi.fn()
    render(
      <ReactFlowProvider>
        <GraphCanvas nodes={nodes} edges={edges} dispatch={dispatch} onDrop={vi.fn()} />
      </ReactFlowProvider>
    )

    fireEvent.click(screen.getByTestId('node-A'))
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SELECTION', nodeId: 'A', edgeId: null })
  })

  it('dispatches SET_SELECTION on edge click', () => {
    const dispatch = vi.fn()
    render(
      <ReactFlowProvider>
        <GraphCanvas nodes={nodes} edges={edges} dispatch={dispatch} onDrop={vi.fn()} />
      </ReactFlowProvider>
    )

    fireEvent.click(screen.getByTestId('edge-e-A-next-B'))
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SELECTION', nodeId: null, edgeId: 'e-A-next-B' })
  })

  it('dispatches SET_SELECTION(null, null) on pane click', () => {
    const dispatch = vi.fn()
    render(
      <ReactFlowProvider>
        <GraphCanvas nodes={nodes} edges={edges} dispatch={dispatch} onDrop={vi.fn()} />
      </ReactFlowProvider>
    )

    fireEvent.click(screen.getByTestId('react-flow-wrapper'))
    expect(dispatch).toHaveBeenCalledWith({ type: 'SET_SELECTION', nodeId: null, edgeId: null })
  })

  it('dispatches DELETE_SELECTED on Delete keydown', () => {
    const dispatch = vi.fn()
    render(
      <ReactFlowProvider>
        <GraphCanvas nodes={nodes} edges={edges} dispatch={dispatch} onDrop={vi.fn()} />
      </ReactFlowProvider>
    )

    const canvas = screen.getByTestId('react-flow-wrapper').closest('[tabindex]')
    fireEvent.keyDown(canvas, { key: 'Delete' })
    expect(dispatch).toHaveBeenCalledWith({ type: 'DELETE_SELECTED' })
  })

  it('calls onDrop when data is dropped', () => {
    const onDrop = vi.fn()
    render(
      <ReactFlowProvider>
        <GraphCanvas nodes={nodes} edges={edges} dispatch={vi.fn()} onDrop={onDrop} />
      </ReactFlowProvider>
    )

    const wrapper = screen.getByTestId('react-flow-wrapper')
    const nodeDef = { type: 'decision', defaultData: { nodeKind: 'main' } }

    fireEvent.drop(wrapper, {
      dataTransfer: {
        getData: () => JSON.stringify(nodeDef),
      },
    })

    // onDrop should have been called with the parsed node def and a position object
    expect(onDrop).toHaveBeenCalled()
    const [defArg, posArg] = onDrop.mock.calls[0]
    expect(defArg.type).toBe('decision')
    expect(posArg).toHaveProperty('x')
    expect(posArg).toHaveProperty('y')
  })

  it('does nothing on drop with no data', () => {
    const onDrop = vi.fn()
    render(
      <ReactFlowProvider>
        <GraphCanvas nodes={nodes} edges={edges} dispatch={vi.fn()} onDrop={onDrop} />
      </ReactFlowProvider>
    )

    const wrapper = screen.getByTestId('react-flow-wrapper')
    fireEvent.drop(wrapper, {
      dataTransfer: { getData: () => '' },
    })

    expect(onDrop).not.toHaveBeenCalled()
  })

  it('handles dragOver by preventing default', () => {
    render(
      <ReactFlowProvider>
        <GraphCanvas nodes={nodes} edges={edges} dispatch={vi.fn()} onDrop={vi.fn()} />
      </ReactFlowProvider>
    )

    const wrapper = screen.getByTestId('react-flow-wrapper')
    const event = new Event('dragover', { bubbles: true, cancelable: true })
    Object.defineProperty(event, 'dataTransfer', { value: { dropEffect: '' } })
    const prevented = !wrapper.dispatchEvent(event)
    // dragOver should call preventDefault
    expect(prevented || event.dataTransfer.dropEffect === 'copy').toBeTruthy()
  })

  it('renders contributing nodes region label', () => {
    render(
      <ReactFlowProvider>
        <GraphCanvas nodes={nodes} edges={edges} dispatch={vi.fn()} onDrop={vi.fn()} />
      </ReactFlowProvider>
    )

    expect(screen.getByText(/contributing nodes/i)).toBeInTheDocument()
  })
})
