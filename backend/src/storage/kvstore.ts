import { WriteAheadLog } from './wal.js';
import { MemTable } from './memtable.js';
import { SSTable } from './sstable.js';
import { CompactionManager } from './compaction.js';
import { StorageMetrics } from '../../../shared/types.js';
import { EventEmitter } from 'events';
import path from 'path';

export class KVStore extends EventEmitter {
  private wal: WriteAheadLog;
  private memTable: MemTable;
  private compactionManager: CompactionManager;
  private dataDir: string;
  private metrics: StorageMetrics;
  private isRecovering: boolean = false;

  constructor(dataDir: string = './data') {
    super();
    this.dataDir = dataDir;
    this.wal = new WriteAheadLog(dataDir);
    this.memTable = new MemTable(30);
    this.compactionManager = new CompactionManager(dataDir);
    
    this.metrics = {
      reads: 0,
      writes: 0,
      deletes: 0,
      memTableSize: 0,
      sstableCount: 0,
      walSize: 0,
      compactionsPending: 0,
      compactionsCompleted: 0
    };
    
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    this.memTable.on('flush', async () => {
      await this.flushMemTable();
    });
    
    this.memTable.on('put', () => {
      this.metrics.writes++;
      this.metrics.memTableSize = this.memTable.getSize();
      this.emit('metrics', this.metrics);
    });
    
    this.memTable.on('delete', () => {
      this.metrics.deletes++;
      this.metrics.memTableSize = this.memTable.getSize();
      this.emit('metrics', this.metrics);
    });
    
    this.compactionManager.on('compaction-started', () => {
      this.metrics.compactionsPending++;
      this.emit('metrics', this.metrics);
    });
    
    this.compactionManager.on('compaction-completed', () => {
      this.metrics.compactionsPending--;
      this.metrics.compactionsCompleted++;
      this.emit('metrics', this.metrics);
    });
  }

  async initialize(): Promise<void> {
    await this.wal.initialize();
    await this.compactionManager.initialize();
    await this.recover();
    
    const sstables = await this.compactionManager.getAllSSTables();
    this.metrics.sstableCount = sstables.length;
    this.metrics.memTableSize = this.memTable.getSize();
    
    this.emit('initialized', this.metrics);
  }

  private async recover(): Promise<void> {
    this.isRecovering = true;
    const entries = await this.wal.recover();
    
    for (const entry of entries) {
      if (entry.operation === 'PUT') {
        this.memTable.put(entry.key, entry.value);
      } else if (entry.operation === 'DELETE') {
        this.memTable.delete(entry.key);
      }
    }
    
    if (this.memTable.isFull()) {
      await this.flushMemTable();
    }
    
    this.isRecovering = false;
    this.emit('recovered', { entriesRecovered: entries.length });
  }

  async put(key: string, value: any): Promise<void> {
    await this.wal.append('PUT', key, value);
    this.memTable.put(key, value);
    
    if (this.memTable.isFull() && !this.isRecovering) {
      await this.flushMemTable();
    }
  }

  async get(key: string): Promise<any | undefined> {
    this.metrics.reads++;
    this.emit('metrics', this.metrics);
    
    const memValue = this.memTable.get(key);
    if (memValue !== undefined) {
      return memValue;
    }
    
    const sstables = await this.compactionManager.getAllSSTables();
    
    for (let i = sstables.length - 1; i >= 0; i--) {
      const value = await sstables[i].get(key);
      if (value !== undefined) {
        return value;
      }
    }
    
    return undefined;
  }

  async delete(key: string): Promise<void> {
    await this.wal.append('DELETE', key);
    this.memTable.delete(key);
    
    if (this.memTable.isFull() && !this.isRecovering) {
      await this.flushMemTable();
    }
  }

  async update(key: string, value: any): Promise<void> {
    await this.put(key, value);
  }

  private async flushMemTable(): Promise<void> {
    if (this.memTable.getSize() === 0) {
      return;
    }
    
    this.emit('flush-started');
    
    const entries = this.memTable.toArray();
    const sstable = new SSTable(this.dataDir, 0, 30);
    await sstable.write(entries);
    
    await this.compactionManager.addSSTable(sstable, 0);
    
    this.memTable.clear();
    
    const checkpointTime = Date.now() - (24 * 60 * 60 * 1000);
    await this.wal.checkpoint(checkpointTime);
    
    const sstables = await this.compactionManager.getAllSSTables();
    this.metrics.sstableCount = sstables.length;
    this.metrics.memTableSize = 0;
    
    this.emit('flush-completed', { entries: entries.length });
    this.emit('metrics', this.metrics);
  }

  async has(key: string): boolean {
    const value = await this.get(key);
    return value !== undefined;
  }

  async keys(): Promise<string[]> {
    const keySet = new Set<string>();
    
    const memKeys = this.memTable.getAllKeys();
    memKeys.forEach(key => keySet.add(key));
    
    const sstables = await this.compactionManager.getAllSSTables();
    for (const sstable of sstables) {
      const entries = await sstable.readAll();
      entries.forEach(entry => {
        if (!entry.deleted) {
          keySet.add(entry.key);
        }
      });
    }
    
    return Array.from(keySet).sort();
  }

  async values(): Promise<any[]> {
    const keys = await this.keys();
    const values: any[] = [];
    
    for (const key of keys) {
      const value = await this.get(key);
      if (value !== undefined) {
        values.push(value);
      }
    }
    
    return values;
  }

  async entries(): Promise<Array<[string, any]>> {
    const keys = await this.keys();
    const entries: Array<[string, any]> = [];
    
    for (const key of keys) {
      const value = await this.get(key);
      if (value !== undefined) {
        entries.push([key, value]);
      }
    }
    
    return entries;
  }

  async clear(): Promise<void> {
    this.memTable.clear();
    
    const sstables = await this.compactionManager.getAllSSTables();
    for (const sstable of sstables) {
      await sstable.delete();
    }
    
    await this.wal.close();
    await this.wal.initialize();
    
    this.metrics = {
      reads: 0,
      writes: 0,
      deletes: 0,
      memTableSize: 0,
      sstableCount: 0,
      walSize: 0,
      compactionsPending: 0,
      compactionsCompleted: 0
    };
    
    this.emit('cleared');
    this.emit('metrics', this.metrics);
  }

  async forceCompaction(): Promise<void> {
    await this.compactionManager.forceCompaction();
  }

  getMetrics(): StorageMetrics {
    return { ...this.metrics };
  }

  getCompactionStats(): any {
    return this.compactionManager.getStats();
  }

  getLevelInfo(): any {
    return this.compactionManager.getLevelInfo();
  }

  async shutdown(): Promise<void> {
    if (this.memTable.getSize() > 0) {
      await this.flushMemTable();
    }
    
    await this.compactionManager.shutdown();
    await this.wal.close();
    
    this.emit('shutdown');
  }
}