import { RedBlackTree } from '../utils/redblacktree.js';
import { KeyValue } from '../../../shared/types.js';
import { EventEmitter } from 'events';

export interface MemTableEntry {
  key: string;
  value: any;
  timestamp: number;
  deleted: boolean;
}

export class MemTable extends EventEmitter {
  private tree: RedBlackTree<string, MemTableEntry>;
  private maxSize: number;
  private approximateSize: number;

  constructor(maxSize: number = 30) {
    super();
    this.tree = new RedBlackTree<string, MemTableEntry>();
    this.maxSize = maxSize;
    this.approximateSize = 0;
  }

  put(key: string, value: any): void {
    const entry: MemTableEntry = {
      key,
      value,
      timestamp: Date.now(),
      deleted: false
    };

    const existing = this.tree.get(key);
    if (!existing) {
      this.approximateSize++;
    }

    this.tree.insert(key, entry);
    this.emit('put', { key, value });

    if (this.approximateSize >= this.maxSize) {
      this.emit('flush');
    }
  }

  get(key: string): any | undefined {
    const entry = this.tree.get(key);
    if (!entry || entry.deleted) {
      return undefined;
    }
    return entry.value;
  }

  delete(key: string): void {
    const entry: MemTableEntry = {
      key,
      value: null,
      timestamp: Date.now(),
      deleted: true
    };

    const existing = this.tree.get(key);
    if (!existing) {
      this.approximateSize++;
    }

    this.tree.insert(key, entry);
    this.emit('delete', { key });

    if (this.approximateSize >= this.maxSize) {
      this.emit('flush');
    }
  }

  has(key: string): boolean {
    const entry = this.tree.get(key);
    return entry !== undefined && !entry.deleted;
  }

  getSize(): number {
    return this.approximateSize;
  }

  isFull(): boolean {
    return this.approximateSize >= this.maxSize;
  }

  clear(): void {
    this.tree.clear();
    this.approximateSize = 0;
    this.emit('clear');
  }

  toArray(): KeyValue[] {
    const entries = this.tree.toArray();
    return entries.map(([_, entry]) => ({
      key: entry.key,
      value: entry.value,
      timestamp: entry.timestamp,
      deleted: entry.deleted
    }));
  }

  forEach(callback: (key: string, value: any, deleted: boolean) => void): void {
    this.tree.forEach((key, entry) => {
      callback(key, entry.value, entry.deleted);
    });
  }

  getSnapshot(): Map<string, MemTableEntry> {
    const snapshot = new Map<string, MemTableEntry>();
    this.tree.forEach((key, entry) => {
      snapshot.set(key, { ...entry });
    });
    return snapshot;
  }

  getAllKeys(): string[] {
    const keys: string[] = [];
    this.tree.forEach((key, entry) => {
      if (!entry.deleted) {
        keys.push(key);
      }
    });
    return keys;
  }

  getRange(startKey: string, endKey: string): KeyValue[] {
    const result: KeyValue[] = [];
    this.tree.forEach((key, entry) => {
      if (key >= startKey && key <= endKey && !entry.deleted) {
        result.push({
          key: entry.key,
          value: entry.value,
          timestamp: entry.timestamp,
          deleted: entry.deleted
        });
      }
    });
    return result;
  }

  getStats(): {
    size: number;
    maxSize: number;
    utilization: number;
    oldestTimestamp: number | null;
    newestTimestamp: number | null;
  } {
    let oldestTimestamp: number | null = null;
    let newestTimestamp: number | null = null;

    this.tree.forEach((_, entry) => {
      if (oldestTimestamp === null || entry.timestamp < oldestTimestamp) {
        oldestTimestamp = entry.timestamp;
      }
      if (newestTimestamp === null || entry.timestamp > newestTimestamp) {
        newestTimestamp = entry.timestamp;
      }
    });

    return {
      size: this.approximateSize,
      maxSize: this.maxSize,
      utilization: this.approximateSize / this.maxSize,
      oldestTimestamp,
      newestTimestamp
    };
  }
}