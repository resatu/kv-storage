export interface KeyValue {
  key: string;
  value: any;
  timestamp: number;
  deleted?: boolean;
}

export interface WALEntry {
  id: string;
  operation: 'PUT' | 'DELETE';
  key: string;
  value?: any;
  timestamp: number;
}

export interface SSTableMeta {
  id: string;
  level: number;
  minKey: string;
  maxKey: string;
  size: number;
  createdAt: number;
  bloomFilter?: Uint8Array;
}

export interface CompactionStats {
  level: number;
  inputFiles: number;
  outputFiles: number;
  bytesRead: number;
  bytesWritten: number;
  duration: number;
}

export interface StorageMetrics {
  reads: number;
  writes: number;
  deletes: number;
  memTableSize: number;
  sstableCount: number;
  walSize: number;
  compactionsPending: number;
  compactionsCompleted: number;
}