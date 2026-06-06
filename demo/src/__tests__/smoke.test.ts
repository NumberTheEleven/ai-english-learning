import { describe, it, expect } from 'vitest'

describe('vitest setup', () => {
  it('should resolve @/ path alias', async () => {
    // This test verifies that the path alias is configured correctly
    // by importing a module using the @/ prefix
    const mod = await import('@/lib/adapters/types')
    expect(mod).toBeDefined()
  })

  it('should have jsdom environment', () => {
    expect(typeof window).toBe('object')
    expect(typeof document).toBe('object')
  })
})