import * as murmurhash from 'murmurhash3js';

export class BloomFilter {
  private size: number;
  private hashFunctions: number;
  private bits: Uint8Array;
  private itemCount: number;

  constructor(expectedItems: number = 1000, falsePositiveRate: number = 0.01) {
    this.size = this.calculateOptimalSize(expectedItems, falsePositiveRate);
    this.hashFunctions = this.calculateOptimalHashFunctions(this.size, expectedItems);
    this.bits = new Uint8Array(Math.ceil(this.size / 8));
    this.itemCount = 0;
  }

  private calculateOptimalSize(n: number, p: number): number {
    return Math.ceil((-n * Math.log(p)) / (Math.log(2) * Math.log(2)));
  }

  private calculateOptimalHashFunctions(m: number, n: number): number {
    return Math.max(1, Math.round((m / n) * Math.log(2)));
  }

  private hash(item: string, seed: number): number {
    const hash = murmurhash.x86.hash32(item, seed);
    return Math.abs(hash) % this.size;
  }

  add(item: string): void {
    for (let i = 0; i < this.hashFunctions; i++) {
      const position = this.hash(item, i);
      const byteIndex = Math.floor(position / 8);
      const bitIndex = position % 8;
      this.bits[byteIndex] |= (1 << bitIndex);
    }
    this.itemCount++;
  }

  contains(item: string): boolean {
    for (let i = 0; i < this.hashFunctions; i++) {
      const position = this.hash(item, i);
      const byteIndex = Math.floor(position / 8);
      const bitIndex = position % 8;
      
      if (!(this.bits[byteIndex] & (1 << bitIndex))) {
        return false;
      }
    }
    return true;
  }

  clear(): void {
    this.bits.fill(0);
    this.itemCount = 0;
  }

  getItemCount(): number {
    return this.itemCount;
  }

  getSize(): number {
    return this.size;
  }

  getHashFunctions(): number {
    return this.hashFunctions;
  }

  serialize(): Buffer {
    const header = Buffer.alloc(12);
    header.writeUInt32LE(this.size, 0);
    header.writeUInt32LE(this.hashFunctions, 4);
    header.writeUInt32LE(this.itemCount, 8);
    return Buffer.concat([header, Buffer.from(this.bits)]);
  }

  static deserialize(buffer: Buffer): BloomFilter {
    const size = buffer.readUInt32LE(0);
    const hashFunctions = buffer.readUInt32LE(4);
    const itemCount = buffer.readUInt32LE(8);
    
    const filter = Object.create(BloomFilter.prototype);
    filter.size = size;
    filter.hashFunctions = hashFunctions;
    filter.itemCount = itemCount;
    filter.bits = new Uint8Array(buffer.slice(12));
    
    return filter;
  }

  estimateFalsePositiveRate(): number {
    const bitsSet = this.countSetBits();
    const ratio = bitsSet / this.size;
    return Math.pow(ratio, this.hashFunctions);
  }

  private countSetBits(): number {
    let count = 0;
    for (let i = 0; i < this.bits.length; i++) {
      let byte = this.bits[i];
      while (byte) {
        count += byte & 1;
        byte >>= 1;
      }
    }
    return count;
  }

  merge(other: BloomFilter): void {
    if (this.size !== other.size || this.hashFunctions !== other.hashFunctions) {
      throw new Error('Cannot merge bloom filters with different parameters');
    }
    
    for (let i = 0; i < this.bits.length; i++) {
      this.bits[i] |= other.bits[i];
    }
    
    this.itemCount += other.itemCount;
  }
}