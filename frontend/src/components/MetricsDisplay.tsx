import React from 'react';
import { StorageMetrics } from '../../../shared/types';
import { TrendingUp, TrendingDown, Activity } from 'lucide-react';

interface MetricsDisplayProps {
  metrics: StorageMetrics;
}

export default function MetricsDisplay({ metrics }: MetricsDisplayProps) {
  const totalOps = metrics.reads + metrics.writes + metrics.deletes;
  const readPercent = totalOps > 0 ? (metrics.reads / totalOps) * 100 : 0;
  const writePercent = totalOps > 0 ? (metrics.writes / totalOps) * 100 : 0;
  const deletePercent = totalOps > 0 ? (metrics.deletes / totalOps) * 100 : 0;

  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
        <Activity className="w-5 h-5 text-blue-400" />
        Performance Metrics
      </h3>
      
      <div className="space-y-3">
        <div className="space-y-1">
          <div className="flex justify-between text-sm">
            <span className="text-gray-400">Total Operations</span>
            <span className="font-mono font-bold">{totalOps}</span>
          </div>
        </div>

        <div className="space-y-2">
          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-green-400">Reads</span>
              <span className="font-mono">{metrics.reads} ({readPercent.toFixed(1)}%)</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div 
                className="bg-green-400 h-2 rounded-full transition-all"
                style={{ width: `${readPercent}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-blue-400">Writes</span>
              <span className="font-mono">{metrics.writes} ({writePercent.toFixed(1)}%)</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div 
                className="bg-blue-400 h-2 rounded-full transition-all"
                style={{ width: `${writePercent}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex justify-between text-sm mb-1">
              <span className="text-red-400">Deletes</span>
              <span className="font-mono">{metrics.deletes} ({deletePercent.toFixed(1)}%)</span>
            </div>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div 
                className="bg-red-400 h-2 rounded-full transition-all"
                style={{ width: `${deletePercent}%` }}
              />
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-gray-700">
          <div className="grid grid-cols-2 gap-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">MemTable</span>
              <span className="font-mono">{metrics.memTableSize}/30</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">SSTables</span>
              <span className="font-mono">{metrics.sstableCount}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Compactions</span>
              <span className="font-mono">{metrics.compactionsCompleted}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Pending</span>
              <span className="font-mono">{metrics.compactionsPending}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}