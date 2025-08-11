import React, { useState } from 'react';
import { Plus, Search, Edit, Trash2, RefreshCw } from 'lucide-react';

interface CRUDPanelProps {
  onOperation: () => void;
}

export default function CRUDPanel({ onOperation }: CRUDPanelProps) {
  const [key, setKey] = useState('');
  const [value, setValue] = useState('');
  const [searchKey, setSearchKey] = useState('');
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handlePut = async () => {
    if (!key || !value) return;
    setLoading(true);
    try {
      const response = await fetch('/api/put', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key, value })
      });
      const data = await response.json();
      setResult({ type: 'success', message: `Added: ${key}` });
      setKey('');
      setValue('');
      onOperation();
    } catch (error) {
      setResult({ type: 'error', message: 'Failed to add key' });
    } finally {
      setLoading(false);
    }
  };

  const handleGet = async () => {
    if (!searchKey) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/get/${searchKey}`);
      if (response.ok) {
        const data = await response.json();
        setResult({ type: 'success', data: data.value, key: searchKey });
      } else if (response.status === 404) {
        setResult({ type: 'error', message: 'Key not found' });
      }
    } catch (error) {
      setResult({ type: 'error', message: 'Failed to get key' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!searchKey) return;
    setLoading(true);
    try {
      const response = await fetch(`/api/delete/${searchKey}`, {
        method: 'DELETE'
      });
      const data = await response.json();
      setResult({ type: 'success', message: `Deleted: ${searchKey}` });
      setSearchKey('');
      onOperation();
    } catch (error) {
      setResult({ type: 'error', message: 'Failed to delete key' });
    } finally {
      setLoading(false);
    }
  };

  const handleCompaction = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/compaction/force', {
        method: 'POST'
      });
      const data = await response.json();
      setResult({ type: 'success', message: 'Compaction triggered' });
      onOperation();
    } catch (error) {
      setResult({ type: 'error', message: 'Failed to trigger compaction' });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-gray-800 rounded-lg p-4">
      <h3 className="text-lg font-semibold mb-4">CRUD Operations</h3>
      
      <div className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm text-gray-400">Add/Update</label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Key"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              className="flex-1 px-3 py-2 bg-gray-700 rounded border border-gray-600 focus:border-blue-400 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Value"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              className="flex-1 px-3 py-2 bg-gray-700 rounded border border-gray-600 focus:border-blue-400 focus:outline-none"
            />
            <button
              onClick={handlePut}
              disabled={loading || !key || !value}
              className="px-4 py-2 bg-blue-600 rounded hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm text-gray-400">Search/Delete</label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="Key"
              value={searchKey}
              onChange={(e) => setSearchKey(e.target.value)}
              className="flex-1 px-3 py-2 bg-gray-700 rounded border border-gray-600 focus:border-blue-400 focus:outline-none"
            />
            <button
              onClick={handleGet}
              disabled={loading || !searchKey}
              className="px-4 py-2 bg-green-600 rounded hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Search className="w-4 h-4" />
            </button>
            <button
              onClick={handleDelete}
              disabled={loading || !searchKey}
              className="px-4 py-2 bg-red-600 rounded hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        <button
          onClick={handleCompaction}
          disabled={loading}
          className="w-full px-4 py-2 bg-purple-600 rounded hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          Force Compaction
        </button>

        {result && (
          <div className={`p-3 rounded text-sm ${
            result.type === 'success' ? 'bg-green-900 text-green-200' : 'bg-red-900 text-red-200'
          }`}>
            {result.message || (
              <div>
                <strong>Key:</strong> {result.key}<br />
                <strong>Value:</strong> {JSON.stringify(result.data)}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}