import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { createServer } from 'http';
import { KVStore } from './storage/kvstore.js';
import { StorageMetrics } from '../../shared/types.js';

const app = express();
const port = 8080;

app.use(cors());
app.use(express.json());

const kvStore = new KVStore('./data');

const server = createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

const broadcastMetrics = (metrics: StorageMetrics) => {
  const message = JSON.stringify({
    type: 'metrics',
    data: metrics
  });
  
  wss.clients.forEach(client => {
    if (client.readyState === 1) {
      client.send(message);
    }
  });
};

const broadcastEvent = (event: string, data: any) => {
  const message = JSON.stringify({
    type: 'event',
    event,
    data
  });
  
  wss.clients.forEach(client => {
    if (client.readyState === 1) {
      client.send(message);
    }
  });
};

kvStore.on('metrics', broadcastMetrics);
kvStore.on('flush-started', () => broadcastEvent('flush-started', {}));
kvStore.on('flush-completed', (data) => broadcastEvent('flush-completed', data));
kvStore.on('recovered', (data) => broadcastEvent('recovered', data));

app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', uptime: process.uptime() });
});

app.post('/api/put', async (req, res) => {
  try {
    const { key, value } = req.body;
    if (!key) {
      return res.status(400).json({ error: 'Key is required' });
    }
    
    await kvStore.put(key, value);
    res.json({ success: true, key, value });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/get/:key', async (req, res) => {
  try {
    const { key } = req.params;
    const value = await kvStore.get(key);
    
    if (value === undefined) {
      return res.status(404).json({ error: 'Key not found' });
    }
    
    res.json({ key, value });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.delete('/api/delete/:key', async (req, res) => {
  try {
    const { key } = req.params;
    await kvStore.delete(key);
    res.json({ success: true, key });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.put('/api/update', async (req, res) => {
  try {
    const { key, value } = req.body;
    if (!key) {
      return res.status(400).json({ error: 'Key is required' });
    }
    
    await kvStore.update(key, value);
    res.json({ success: true, key, value });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/keys', async (req, res) => {
  try {
    const keys = await kvStore.keys();
    res.json({ keys });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/entries', async (req, res) => {
  try {
    const entries = await kvStore.entries();
    res.json({ entries });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/metrics', async (req, res) => {
  try {
    const metrics = kvStore.getMetrics();
    res.json(metrics);
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/compaction/stats', async (req, res) => {
  try {
    const stats = kvStore.getCompactionStats();
    res.json({ stats });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.get('/api/levels', async (req, res) => {
  try {
    const levels = kvStore.getLevelInfo();
    res.json({ levels });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.post('/api/compaction/force', async (req, res) => {
  try {
    await kvStore.forceCompaction();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

app.post('/api/clear', async (req, res) => {
  try {
    await kvStore.clear();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: (error as Error).message });
  }
});

wss.on('connection', (ws) => {
  console.log('WebSocket client connected');
  
  ws.send(JSON.stringify({
    type: 'connected',
    data: { timestamp: Date.now() }
  }));
  
  const metrics = kvStore.getMetrics();
  ws.send(JSON.stringify({
    type: 'metrics',
    data: metrics
  }));
  
  ws.on('close', () => {
    console.log('WebSocket client disconnected');
  });
});

async function startServer() {
  try {
    await kvStore.initialize();
    
    server.listen(port, () => {
      console.log(`🚀 KV-Store server running at http://localhost:${port}`);
      console.log(`📡 WebSocket server running at ws://localhost:${port}/ws`);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

process.on('SIGINT', async () => {
  console.log('\n🛑 Shutting down gracefully...');
  await kvStore.shutdown();
  server.close();
  process.exit(0);
});

startServer();