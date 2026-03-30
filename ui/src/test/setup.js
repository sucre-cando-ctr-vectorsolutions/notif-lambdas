import '@testing-library/jest-dom'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

afterEach(() => {
  cleanup()
})

// Stub ResizeObserver (used by React Flow)
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver = ResizeObserverStub

// Stub IntersectionObserver
class IntersectionObserverStub {
  constructor() { this.observe = vi.fn(); this.unobserve = vi.fn(); this.disconnect = vi.fn() }
}
globalThis.IntersectionObserver = IntersectionObserverStub

// Stub DOMMatrixReadOnly (used by React Flow transforms)
if (!globalThis.DOMMatrixReadOnly) {
  globalThis.DOMMatrixReadOnly = class DOMMatrixReadOnly {
    constructor() { this.m41 = 0; this.m42 = 0; this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0 }
    transformPoint() { return { x: 0, y: 0, z: 0, w: 1 } }
  }
}
