import { SSTable } from './sstable.js';
import { KeyValue, CompactionStats } from '../../../shared/types.js';
import { EventEmitter } from 'events';
import fs from 'fs/promises';
import path from 'path';

interface CompactionLevel {
  level: number;
  sstables: SSTable[];
  maxSize: number;
  maxFiles: number;
}

export class CompactionManager extends EventEmitter {
  private levels: CompactionLevel[] = [];
  private dataDir: string;
  private maxLevels: number;
  private isCompacting: boolean = false;
  private compactionInterval: NodeJS.Timeout | null = null;
  private stats: CompactionStats[] = [];

  constructor(dataDir: string, maxLevels: number = 5) {
    super();
    this.dataDir = dataDir;
    this.maxLevels = maxLevels;
    
    for (let i = 0; i < maxLevels; i++) {
      this.levels.push({
        level: i,
        sstables: [],
        maxSize: Math.pow(10, i + 1),
        maxFiles: i === 0 ? 4 : Math.pow(10, i)
      });
    }
  }

  async initialize(): Promise<void> {
    await this.loadExistingSSTables();
    this.startBackgroundCompaction();
  }

  private async loadExistingSSTables(): Promise<void> {
    for (let level = 0; level < this.maxLevels; level++) {
      const levelDir = path.join(this.dataDir, 'sstables', `level-${level}`);
      
      try {
        await fs.access(levelDir);
        const files = await fs.readdir(levelDir);
        const metaFiles = files.filter(f => f.endsWith('.meta'));
        
        for (const metaFile of metaFiles) {
          const metaPath = path.join(levelDir, metaFile);
          const sstable = await SSTable.loadFromMeta(this.dataDir, metaPath);
          this.levels[level].sstables.push(sstable);
        }
      } catch (err) {
        // Directory doesn't exist yet
      }
    }
  }

  async addSSTable(sstable: SSTable, level: number = 0): Promise<void> {
    if (level >= this.maxLevels) {
      throw new Error(`Level ${level} exceeds maximum levels`);
    }
    
    this.levels[level].sstables.push(sstable);
    this.emit('sstable-added', { level, id: sstable.getId() });
    
    if (this.shouldCompact(level)) {
      await this.compact(level);
    }
  }

  private shouldCompact(level: number): boolean {
    const levelConfig = this.levels[level];
    return levelConfig.sstables.length > levelConfig.maxFiles;
  }

  private startBackgroundCompaction(): void {
    if (this.compactionInterval) {
      clearInterval(this.compactionInterval);
    }
    
    this.compactionInterval = setInterval(async () => {
      if (!this.isCompacting) {
        await this.performBackgroundCompaction();
      }
    }, 30000); // Run every 30 seconds
  }

  private async performBackgroundCompaction(): Promise<void> {
    for (let level = 0; level < this.maxLevels - 1; level++) {
      if (this.shouldCompact(level)) {
        await this.compact(level);
      }
    }
  }

  async compact(level: number): Promise<void> {
    if (this.isCompacting || level >= this.maxLevels - 1) {
      return;
    }
    
    this.isCompacting = true;
    const startTime = Date.now();
    
    try {
      const levelConfig = this.levels[level];
      const sstablesToCompact = this.selectSSTablesToCompact(level);
      
      if (sstablesToCompact.length === 0) {
        return;
      }
      
      this.emit('compaction-started', { level, tables: sstablesToCompact.length });
      
      const mergedEntries = await this.mergeSSTables(sstablesToCompact);
      const filteredEntries = this.removeTombstones(mergedEntries);
      const dedupedEntries = this.deduplicateEntries(filteredEntries);
      
      const newSSTables = await this.createNewSSTables(dedupedEntries, level + 1);
      
      for (const sstable of sstablesToCompact) {
        await sstable.delete();
        const index = levelConfig.sstables.indexOf(sstable);
        if (index > -1) {
          levelConfig.sstables.splice(index, 1);
        }
      }
      
      for (const newSSTable of newSSTables) {
        await this.addSSTable(newSSTable, level + 1);
      }
      
      const stats: CompactionStats = {
        level,
        inputFiles: sstablesToCompact.length,
        outputFiles: newSSTables.length,
        bytesRead: mergedEntries.length * 100,
        bytesWritten: dedupedEntries.length * 100,
        duration: Date.now() - startTime
      };
      
      this.stats.push(stats);
      this.emit('compaction-completed', stats);
      
    } finally {
      this.isCompacting = false;
    }
  }

  private selectSSTablesToCompact(level: number): SSTable[] {
    const levelConfig = this.levels[level];
    const numToCompact = Math.min(
      levelConfig.sstables.length,
      Math.ceil(levelConfig.maxFiles / 2)
    );
    
    return levelConfig.sstables
      .sort((a, b) => a.getMeta().createdAt - b.getMeta().createdAt)
      .slice(0, numToCompact);
  }

  private async mergeSSTables(sstables: SSTable[]): Promise<KeyValue[]> {
    const allEntries: KeyValue[] = [];
    
    for (const sstable of sstables) {
      const entries = await sstable.readAll();
      allEntries.push(...entries);
    }
    
    allEntries.sort((a, b) => {
      const keyComp = a.key.localeCompare(b.key);
      if (keyComp !== 0) return keyComp;
      return b.timestamp - a.timestamp;
    });
    
    return allEntries;
  }

  private removeTombstones(entries: KeyValue[]): KeyValue[] {
    const tombstoneTimeout = 7 * 24 * 60 * 60 * 1000; // 7 days
    const now = Date.now();
    
    return entries.filter(entry => {
      if (!entry.deleted) return true;
      return (now - entry.timestamp) < tombstoneTimeout;
    });
  }

  private deduplicateEntries(entries: KeyValue[]): KeyValue[] {
    const seen = new Map<string, KeyValue>();
    
    for (const entry of entries) {
      const existing = seen.get(entry.key);
      if (!existing || entry.timestamp > existing.timestamp) {
        seen.set(entry.key, entry);
      }
    }
    
    return Array.from(seen.values()).sort((a, b) => a.key.localeCompare(b.key));
  }

  private async createNewSSTables(entries: KeyValue[], level: number): Promise<SSTable[]> {
    const sstables: SSTable[] = [];
    const maxSize = 30;
    
    for (let i = 0; i < entries.length; i += maxSize) {
      const batch = entries.slice(i, i + maxSize);
      const sstable = new SSTable(this.dataDir, level, maxSize);
      await sstable.write(batch);
      sstables.push(sstable);
    }
    
    return sstables;
  }

  async forceCompaction(): Promise<void> {
    for (let level = 0; level < this.maxLevels - 1; level++) {
      if (this.levels[level].sstables.length > 1) {
        await this.compact(level);
      }
    }
  }

  async getAllSSTables(): Promise<SSTable[]> {
    const allSSTables: SSTable[] = [];
    for (const level of this.levels) {
      allSSTables.push(...level.sstables);
    }
    return allSSTables;
  }

  getStats(): CompactionStats[] {
    return [...this.stats];
  }

  getLevelInfo(): Array<{level: number, tables: number, size: number}> {
    return this.levels.map(level => ({
      level: level.level,
      tables: level.sstables.length,
      size: level.sstables.reduce((sum, sst) => sum + sst.getSize(), 0)
    }));
  }

  async shutdown(): Promise<void> {
    if (this.compactionInterval) {
      clearInterval(this.compactionInterval);
      this.compactionInterval = null;
    }
    
    while (this.isCompacting) {
      await new Promise(resolve => setTimeout(resolve, 100));
    }
  }
}