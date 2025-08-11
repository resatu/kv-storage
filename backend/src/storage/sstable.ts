import fs from 'fs/promises';
import { createReadStream, createWriteStream } from 'fs';
import path from 'path';
import { KeyValue, SSTableMeta } from '../../../shared/types.js';
import { BloomFilter } from '../utils/bloomfilter.js';
import { createHash } from 'crypto';
import { EventEmitter } from 'events';
import { promisify } from 'util';
import { pipeline } from 'stream';

const pipelineAsync = promisify(pipeline);

interface SSTableEntry {
  key: string;
  value: any;
  timestamp: number;
  deleted: boolean;
}

interface IndexEntry {
  key: string;
  offset: number;
  size: number;
}

export class SSTable extends EventEmitter {
  private id: string;
  private level: number;
  private dataPath: string;
  private indexPath: string;
  private bloomPath: string;
  private metaPath: string;
  private bloomFilter: BloomFilter | null = null;
  private index: IndexEntry[] = [];
  private meta: SSTableMeta;
  private maxSize: number;

  constructor(dataDir: string, level: number = 0, maxSize: number = 30) {
    super();
    this.id = `sst-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    this.level = level;
    this.maxSize = maxSize;
    
    const sstDir = path.join(dataDir, 'sstables', `level-${level}`);
    this.dataPath = path.join(sstDir, `${this.id}.data`);
    this.indexPath = path.join(sstDir, `${this.id}.index`);
    this.bloomPath = path.join(sstDir, `${this.id}.bloom`);
    this.metaPath = path.join(sstDir, `${this.id}.meta`);
    
    this.meta = {
      id: this.id,
      level: level,
      minKey: '',
      maxKey: '',
      size: 0,
      createdAt: Date.now()
    };
  }

  async write(entries: KeyValue[]): Promise<void> {
    if (entries.length === 0) return;
    
    entries.sort((a, b) => a.key.localeCompare(b.key));
    
    if (entries.length > this.maxSize) {
      entries = entries.slice(0, this.maxSize);
    }
    
    await fs.mkdir(path.dirname(this.dataPath), { recursive: true });
    
    this.bloomFilter = new BloomFilter(entries.length, 0.01);
    this.index = [];
    
    const dataStream = createWriteStream(this.dataPath);
    let offset = 0;
    
    for (const entry of entries) {
      this.bloomFilter.add(entry.key);
      
      const data = this.serializeEntry(entry);
      const size = data.length;
      
      this.index.push({
        key: entry.key,
        offset,
        size
      });
      
      await new Promise((resolve, reject) => {
        dataStream.write(data, (err) => {
          if (err) reject(err);
          else resolve(undefined);
        });
      });
      
      offset += size;
    }
    
    await new Promise(resolve => dataStream.end(resolve));
    
    this.meta.minKey = entries[0].key;
    this.meta.maxKey = entries[entries.length - 1].key;
    this.meta.size = entries.length;
    
    await this.writeIndex();
    await this.writeBloomFilter();
    await this.writeMeta();
    
    this.emit('written', this.meta);
  }

  private serializeEntry(entry: KeyValue): Buffer {
    const json = JSON.stringify({
      key: entry.key,
      value: entry.value,
      timestamp: entry.timestamp,
      deleted: entry.deleted || false
    });
    
    const data = Buffer.from(json, 'utf-8');
    const length = Buffer.alloc(4);
    length.writeUInt32LE(data.length, 0);
    
    return Buffer.concat([length, data]);
  }

  private async writeIndex(): Promise<void> {
    const indexData = JSON.stringify(this.index);
    await fs.writeFile(this.indexPath, indexData, 'utf-8');
  }

  private async writeBloomFilter(): Promise<void> {
    if (this.bloomFilter) {
      const data = this.bloomFilter.serialize();
      await fs.writeFile(this.bloomPath, data);
    }
  }

  private async writeMeta(): Promise<void> {
    const metaData = JSON.stringify(this.meta);
    await fs.writeFile(this.metaPath, metaData, 'utf-8');
  }

  async load(): Promise<void> {
    try {
      const [indexData, bloomData, metaData] = await Promise.all([
        fs.readFile(this.indexPath, 'utf-8'),
        fs.readFile(this.bloomPath),
        fs.readFile(this.metaPath, 'utf-8')
      ]);
      
      this.index = JSON.parse(indexData);
      this.bloomFilter = BloomFilter.deserialize(bloomData);
      this.meta = JSON.parse(metaData);
    } catch (err) {
      throw new Error(`Failed to load SSTable ${this.id}: ${err}`);
    }
  }

  async get(key: string): Promise<any | undefined> {
    if (this.bloomFilter && !this.bloomFilter.contains(key)) {
      return undefined;
    }
    
    const indexEntry = this.findInIndex(key);
    if (!indexEntry) {
      return undefined;
    }
    
    const entry = await this.readEntry(indexEntry.offset, indexEntry.size);
    
    if (entry.deleted) {
      return undefined;
    }
    
    return entry.value;
  }

  private findInIndex(key: string): IndexEntry | undefined {
    let left = 0;
    let right = this.index.length - 1;
    
    while (left <= right) {
      const mid = Math.floor((left + right) / 2);
      const comparison = key.localeCompare(this.index[mid].key);
      
      if (comparison === 0) {
        return this.index[mid];
      } else if (comparison < 0) {
        right = mid - 1;
      } else {
        left = mid + 1;
      }
    }
    
    return undefined;
  }

  private async readEntry(offset: number, size: number): Promise<SSTableEntry> {
    const fd = await fs.open(this.dataPath, 'r');
    const buffer = Buffer.alloc(size);
    
    await fd.read(buffer, 0, size, offset);
    await fd.close();
    
    const json = buffer.toString('utf-8');
    return JSON.parse(json);
  }

  async readAll(): Promise<KeyValue[]> {
    const entries: KeyValue[] = [];
    
    for (const indexEntry of this.index) {
      const entry = await this.readEntry(indexEntry.offset, indexEntry.size);
      entries.push({
        key: entry.key,
        value: entry.value,
        timestamp: entry.timestamp,
        deleted: entry.deleted
      });
    }
    
    return entries;
  }

  async delete(): Promise<void> {
    await Promise.all([
      fs.unlink(this.dataPath).catch(() => {}),
      fs.unlink(this.indexPath).catch(() => {}),
      fs.unlink(this.bloomPath).catch(() => {}),
      fs.unlink(this.metaPath).catch(() => {})
    ]);
    
    this.emit('deleted', this.id);
  }

  getId(): string {
    return this.id;
  }

  getLevel(): number {
    return this.level;
  }

  getMeta(): SSTableMeta {
    return { ...this.meta };
  }

  getSize(): number {
    return this.meta.size;
  }

  containsKey(key: string): boolean {
    if (key < this.meta.minKey || key > this.meta.maxKey) {
      return false;
    }
    
    if (this.bloomFilter) {
      return this.bloomFilter.contains(key);
    }
    
    return this.findInIndex(key) !== undefined;
  }

  async getRange(startKey: string, endKey: string): Promise<KeyValue[]> {
    const entries: KeyValue[] = [];
    
    for (const indexEntry of this.index) {
      if (indexEntry.key >= startKey && indexEntry.key <= endKey) {
        const entry = await this.readEntry(indexEntry.offset, indexEntry.size);
        if (!entry.deleted) {
          entries.push({
            key: entry.key,
            value: entry.value,
            timestamp: entry.timestamp,
            deleted: entry.deleted
          });
        }
      }
    }
    
    return entries;
  }

  static async loadFromMeta(dataDir: string, metaPath: string): Promise<SSTable> {
    const metaData = await fs.readFile(metaPath, 'utf-8');
    const meta = JSON.parse(metaData) as SSTableMeta;
    
    const sstable = new SSTable(dataDir, meta.level);
    sstable.id = meta.id;
    sstable.meta = meta;
    
    const sstDir = path.join(dataDir, 'sstables', `level-${meta.level}`);
    sstable.dataPath = path.join(sstDir, `${meta.id}.data`);
    sstable.indexPath = path.join(sstDir, `${meta.id}.index`);
    sstable.bloomPath = path.join(sstDir, `${meta.id}.bloom`);
    sstable.metaPath = metaPath;
    
    await sstable.load();
    return sstable;
  }
}