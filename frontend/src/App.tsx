import React, { useState, useEffect } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import Dashboard from './components/Dashboard';
import CRUDPanel from './components/CRUDPanel';
import MetricsDisplay from './components/MetricsDisplay';
import SSTableVisualization from './components/SSTableVisualization';
import { useWebSocket } from './hooks/useWebSocket';
import { StorageMetrics } from '../../shared/types';

const queryClient = new QueryClient();

function AppContent() {
  const [metrics, setMetrics] = useState<StorageMetrics>({
    reads: 0,
    writes: 0,
    deletes: 0,
    memTableSize: 0,
    sstableCount: 0,
    walSize: 0,
    compactionsPending: 0,
    compactionsCompleted: 0
  });

  const [events, setEvents] = useState<any[]>([]);
  
  const { isConnected, lastMessage } = useWebSocket('ws://localhost:8080/ws', {
    onMessage: (message) => {
      const data = JSON.parse(message);
      if (data.type === 'metrics') {
        setMetrics(data.data);
      } else if (data.type === 'event') {
        setEvents(prev => [...prev.slice(-9), { ...data, timestamp: Date.now() }]);
      }
    }
  });

  return (
    <div className="min-h-screen bg-gray-900 text-gray-100">
      <header className="bg-gray-800 border-b border-gray-700">
        <div className="container mx-auto px-4 py-4">
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <span className="text-blue-400">KV-Storage</span>
            <span className="text-sm text-gray-400">LSM Tree Implementation</span>
            {isConnected && (
              <span className="ml-auto text-sm text-green-400 flex items-center gap-1">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                Connected
              </span>
            )}
          </h1>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            <Dashboard metrics={metrics} />
            <SSTableVisualization />
          </div>
          
          <div className="space-y-6">
            <CRUDPanel onOperation={() => {}} />
            <MetricsDisplay metrics={metrics} />
            
            <div className="bg-gray-800 rounded-lg p-4">
              <h3 className="text-lg font-semibold mb-3">Recent Events</h3>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {events.length === 0 ? (
                  <p className="text-gray-500 text-sm">No events yet</p>
                ) : (
                  events.map((event, i) => (
                    <div key={i} className="text-xs text-gray-400 font-mono">
                      {new Date(event.timestamp).toLocaleTimeString()}: {event.event}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
    </QueryClientProvider>
  );
}

export default App;