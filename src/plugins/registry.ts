/**
 * One registry pattern for every extension kind. Items keep registration
 * order (built-ins first), IDs are unique per kind, and every item remembers
 * the plugin that contributed it so a failing plugin can be withdrawn.
 */
export class ContributionRegistry<T> {
  /** Live array in registration order. Existing modules export it directly. */
  readonly items: T[];
  private readonly owners = new Map<string, string>();
  private readonly listeners = new Set<() => void>();

  /** `backing` lets an existing exported array (e.g. ENGINES) become the live list. */
  constructor(readonly kind: string, private readonly key: (item: T) => string, backing: T[] = []) {
    if (backing.length) throw new Error('Start registries empty; register built-ins through a plugin.');
    this.items = backing;
  }

  idOf(item: T): string { return this.key(item); }
  has(id: string): boolean { return this.owners.has(id); }
  get(id: string): T | undefined { return this.items.find(item => this.key(item) === id); }
  owner(id: string): string | undefined { return this.owners.get(id); }
  ids(): string[] { return this.items.map(this.key); }

  /** Throws (and changes nothing) if any ID is already registered or repeated. */
  add(pluginId: string, entries: readonly T[]): void {
    const seen = new Set<string>();
    for (const entry of entries) {
      const id = this.key(entry);
      if (this.owners.has(id)) throw new Error(`${this.kind} "${id}" is already registered by ${this.owners.get(id)}.`);
      if (seen.has(id)) throw new Error(`${this.kind} "${id}" is listed twice.`);
      seen.add(id);
    }
    for (const entry of entries) { this.items.push(entry); this.owners.set(this.key(entry), pluginId); }
    if (entries.length) this.emit();
  }

  /** Remove everything a plugin contributed. Returns the removed items. */
  remove(pluginId: string): T[] {
    const removed = this.items.filter(item => this.owners.get(this.key(item)) === pluginId);
    if (!removed.length) return removed;
    for (const item of removed) this.owners.delete(this.key(item));
    const kept = this.items.filter(item => !removed.includes(item));
    this.items.length = 0;
    this.items.push(...kept);
    this.emit();
    return removed;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private emit(): void { for (const listener of this.listeners) listener(); }
}
