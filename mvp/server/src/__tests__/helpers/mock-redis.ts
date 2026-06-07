/**
 * In-memory Redis mock for testing
 * Implements the subset of Redis commands used by AgendaService
 */

export class MockRedis {
  private store: Map<string, string> = new Map();

  async get(key: string): Promise<string | null> {
    return this.store.get(key) ?? null;
  }

  async set(key: string, value: string, ..._args: any[]): Promise<"OK"> {
    this.store.set(key, value);
    return "OK";
  }

  async del(key: string): Promise<number> {
    return this.store.delete(key) ? 1 : 0;
  }

  async exists(key: string): Promise<number> {
    return this.store.has(key) ? 1 : 0;
  }

  async hset(key: string, field: string, value: string): Promise<number> {
    const existing = this.store.get(key);
    const obj = existing ? JSON.parse(existing) : {};
    const isNew = !(field in obj);
    obj[field] = value;
    this.store.set(key, JSON.stringify(obj));
    return isNew ? 1 : 0;
  }

  async hget(key: string, field: string): Promise<string | null> {
    const existing = this.store.get(key);
    if (!existing) return null;
    const obj = JSON.parse(existing);
    return obj[field] ?? null;
  }

  async hgetall(key: string): Promise<Record<string, string>> {
    const existing = this.store.get(key);
    if (!existing) return {};
    return JSON.parse(existing);
  }

  async expire(key: string, _seconds: number): Promise<number> {
    // No-op in mock — keys don't expire
    return this.store.has(key) ? 1 : 0;
  }

  async quit(): Promise<"OK"> {
    this.store.clear();
    return "OK";
  }

  /** Test helper: clear all data */
  clear(): void {
    this.store.clear();
  }

  /** Test helper: get raw store size */
  get size(): number {
    return this.store.size;
  }
}
