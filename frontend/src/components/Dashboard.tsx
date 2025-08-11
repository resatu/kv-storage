import React from 'react';
import { StorageMetrics } from '../../../shared/types';
import { Database, HardDrive, Activity, Layers } from 'lucide-react';

interface DashboardProps {
  metrics: StorageMetrics;
}

export default function Dashboard({ metrics }: DashboardProps) {
  return (
    <div className="bg-gray-800 rounded-lg p-6">
      <h2 className="text-xl font-bold mb-4">Storage Overview</h2>
      
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <Database className="w-5 h-5 text-blue-400" />
            <span className="text-sm text-gray-400">MemTable</span>
          </div>
          <div className="text-2xl font-bold">{metrics.memTableSize}/30</div>
          <div className="w-full bg-gray-600 rounded-full h-2 mt-2">
            <div 
              className="bg-blue-400 h-2 rounded-full transition-all"
              style={{ width: `${(metrics.memTableSize / 30) * 100}%` }}
            />
          </div>
        </div>

        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <HardDrive className="w-5 h-5 text-green-400" />
            <span className="text-sm text-gray-400">SSTables</span>
          </div>
          <div className="text-2xl font-bold">{metrics.sstableCount}</div>
        </div>

        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <Activity className="w-5 h-5 text-yellow-400" />
            <span className="text-sm text-gray-400">Operations</span>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <span>R:</span>
              <span className="font-mono">{metrics.reads}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>W:</span>
              <span className="font-mono">{metrics.writes}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>D:</span>
              <span className="font-mono">{metrics.deletes}</span>
            </div>
          </div>
        </div>

        <div className="bg-gray-700 rounded-lg p-4">
          <div className="flex items-center justify-between mb-2">
            <Layers className="w-5 h-5 text-purple-400" />
            <span className="text-sm text-gray-400">Compaction</span>
          </div>
          <div className="space-y-1">
            <div className="flex justify-between text-sm">
              <span>Pending:</span>
              <span className="font-mono">{metrics.compactionsPending}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span>Done:</span>
              <span className="font-mono">{metrics.compactionsCompleted}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}