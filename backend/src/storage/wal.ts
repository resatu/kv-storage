import fs from 'fs/promises';
import { createWriteStream, createReadStream, WriteStream } from 'fs';
import path from 'path';
import { WALEntry } from '../../../shared/types.js';
import { createHash } from 'crypto';
import { EventEmitter } from 'events';

export class WriteAheadLog extends EventEmitter {
  private walPath: string;
  private currentFile: string;
  private writeStream: WriteStream | null = null;
  private sequenceNumber: number = 0;
  private rotationSize: number;
  private dataDir: string;

  constructor(dataDir: string = './data', rotationSize: number = 10 * 1024 * 1024) {
    super();
    this.dataDir = dataDir;
    this.walPath = path.join(dataDir, 'wal');
    this.currentFile = '';
    this.rotationSize = rotationSize;
  }

  async initialize(): Promise<void> {
    await fs.mkdir(this.walPath, { recursive: true });
    const files = await this.getWALFiles();
    
    if (files.length > 0) {
      this.currentFile = files[files.length - 1];
      await this.recoverSequenceNumber();
    } else {
      await this.createNewWALFile();
    }
    
    this.writeStream = createWriteStream(
      path.join(this.walPath, this.currentFile),
      { flags: 'a' }
    );
  }

  private async createNewWALFile(): Promise<void> {
    const timestamp = Date.now();
    this.currentFile = `wal-${timestamp}.log`;
    const filePath = path.join(this.walPath, this.currentFile);
    await fs.writeFile(filePath, '');
  }

  private async recoverSequenceNumber(): Promise<void> {
    const entries = await this.readWALFile(this.currentFile);
    if (entries.length > 0) {
      const lastEntry = entries[entries.length - 1];
      this.sequenceNumber = parseInt(lastEntry.id.split('-')[1]) + 1;
    }
  }

  async append(operation: 'PUT' | 'DELETE', key: string, value?: any): Promise<WALEntry> {
    const entry: WALEntry = {
      id: `wal-${this.sequenceNumber++}`,
      operation,
      key,
      value,
      timestamp: Date.now()
    };

    const data = JSON.stringify(entry);
    const checksum = this.calculateChecksum(data);
    const record = `${data.length}:${checksum}:${data}\n`;

    await this.checkRotation();

    return new Promise((resolve, reject) => {
      if (!this.writeStream) {
        reject(new Error('WAL not initialized'));
        return;
      }

      this.writeStream.write(record, (err) => {
        if (err) {
          reject(err);
        } else {
          this.emit('entry', entry);
          resolve(entry);
        }
      });
    });
  }

  private calculateChecksum(data: string): string {
    return createHash('md5').update(data).digest('hex').substring(0, 8);
  }

  private async checkRotation(): Promise<void> {
    const filePath = path.join(this.walPath, this.currentFile);
    const stats = await fs.stat(filePath);
    
    if (stats.size >= this.rotationSize) {
      await this.rotate();
    }
  }

  private async rotate(): Promise<void> {
    if (this.writeStream) {
      this.writeStream.end();
      this.writeStream = null;
    }

    await this.createNewWALFile();
    this.writeStream = createWriteStream(
      path.join(this.walPath, this.currentFile),
      { flags: 'a' }
    );
  }

  async recover(): Promise<WALEntry[]> {
    const files = await this.getWALFiles();
    const allEntries: WALEntry[] = [];

    for (const file of files) {
      const entries = await this.readWALFile(file);
      allEntries.push(...entries);
    }

    return allEntries.sort((a, b) => a.timestamp - b.timestamp);
  }

  private async readWALFile(filename: string): Promise<WALEntry[]> {
    const filePath = path.join(this.walPath, filename);
    const entries: WALEntry[] = [];

    try {
      const content = await fs.readFile(filePath, 'utf-8');
      const lines = content.split('\n').filter(line => line.trim());

      for (const line of lines) {
        try {
          const [lengthStr, checksum, ...dataParts] = line.split(':');
          const data = dataParts.join(':');
          const expectedLength = parseInt(lengthStr);
          
          if (data.length !== expectedLength) {
            console.error(`Corrupted entry: length mismatch`);
            continue;
          }

          const calculatedChecksum = this.calculateChecksum(data);
          if (calculatedChecksum !== checksum) {
            console.error(`Corrupted entry: checksum mismatch`);
            continue;
          }

          const entry = JSON.parse(data) as WALEntry;
          entries.push(entry);
        } catch (err) {
          console.error(`Failed to parse WAL entry: ${err}`);
        }
      }
    } catch (err) {
      if ((err as any).code !== 'ENOENT') {
        throw err;
      }
    }

    return entries;
  }

  private async getWALFiles(): Promise<string[]> {
    try {
      const files = await fs.readdir(this.walPath);
      return files
        .filter(f => f.startsWith('wal-') && f.endsWith('.log'))
        .sort();
    } catch {
      return [];
    }
  }

  async checkpoint(beforeTimestamp: number): Promise<void> {
    const files = await this.getWALFiles();
    
    for (const file of files) {
      const entries = await this.readWALFile(file);
      const hasRecentEntries = entries.some(e => e.timestamp >= beforeTimestamp);
      
      if (!hasRecentEntries && file !== this.currentFile) {
        await fs.unlink(path.join(this.walPath, file));
      }
    }
  }

  async close(): Promise<void> {
    if (this.writeStream) {
      await new Promise((resolve) => {
        this.writeStream!.end(resolve);
      });
      this.writeStream = null;
    }
  }

  async flush(): Promise<void> {
    if (this.writeStream) {
      await new Promise((resolve, reject) => {
        this.writeStream!.once('error', reject);
        this.writeStream!.once('finish', resolve);
        this.writeStream!.end();
      });
      
      this.writeStream = createWriteStream(
        path.join(this.walPath, this.currentFile),
        { flags: 'a' }
      );
    }
  }
}