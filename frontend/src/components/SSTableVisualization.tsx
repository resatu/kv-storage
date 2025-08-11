import React, { useEffect, useState, useRef } from 'react';
import * as d3 from 'd3';
import { Layers } from 'lucide-react';

interface LevelInfo {
  level: number;
  tables: number;
  size: number;
}

export default function SSTableVisualization() {
  const [levels, setLevels] = useState<LevelInfo[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    fetchLevels();
    const interval = setInterval(fetchLevels, 5000);
    return () => clearInterval(interval);
  }, []);

  const fetchLevels = async () => {
    try {
      const response = await fetch('/api/levels');
      const data = await response.json();
      setLevels(data.levels || []);
    } catch (error) {
      console.error('Failed to fetch levels:', error);
    }
  };

  useEffect(() => {
    if (!svgRef.current || levels.length === 0) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const width = svgRef.current.clientWidth;
    const height = 300;
    const margin = { top: 20, right: 20, bottom: 40, left: 60 };
    const innerWidth = width - margin.left - margin.right;
    const innerHeight = height - margin.top - margin.bottom;

    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    const maxTables = Math.max(...levels.map(l => l.tables), 10);

    const xScale = d3.scaleBand()
      .domain(levels.map(l => `Level ${l.level}`))
      .range([0, innerWidth])
      .padding(0.2);

    const yScale = d3.scaleLinear()
      .domain([0, maxTables])
      .range([innerHeight, 0]);

    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(d3.axisBottom(xScale))
      .attr('class', 'text-gray-400');

    g.append('g')
      .call(d3.axisLeft(yScale))
      .attr('class', 'text-gray-400');

    g.selectAll('.bar')
      .data(levels)
      .enter()
      .append('rect')
      .attr('class', 'bar')
      .attr('x', d => xScale(`Level ${d.level}`)!)
      .attr('y', d => yScale(d.tables))
      .attr('width', xScale.bandwidth())
      .attr('height', d => innerHeight - yScale(d.tables))
      .attr('fill', (d, i) => {
        const colors = ['#60a5fa', '#34d399', '#fbbf24', '#f87171', '#a78bfa'];
        return colors[i % colors.length];
      })
      .attr('opacity', 0.8);

    g.selectAll('.label')
      .data(levels)
      .enter()
      .append('text')
      .attr('class', 'label')
      .attr('x', d => xScale(`Level ${d.level}`)! + xScale.bandwidth() / 2)
      .attr('y', d => yScale(d.tables) - 5)
      .attr('text-anchor', 'middle')
      .attr('fill', '#e5e7eb')
      .attr('font-size', '12px')
      .text(d => d.tables > 0 ? `${d.tables} (${d.size})` : '');

  }, [levels]);

  return (
    <div className="bg-gray-800 rounded-lg p-6">
      <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
        <Layers className="w-5 h-5 text-purple-400" />
        SSTable Hierarchy
      </h2>
      
      <div className="bg-gray-900 rounded p-4">
        <svg
          ref={svgRef}
          width="100%"
          height="300"
          className="w-full"
          style={{ minHeight: '300px' }}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 md:grid-cols-5 gap-2">
        {levels.map((level) => (
          <div key={level.level} className="bg-gray-700 rounded p-2 text-center">
            <div className="text-xs text-gray-400">Level {level.level}</div>
            <div className="text-lg font-bold">{level.tables}</div>
            <div className="text-xs text-gray-500">{level.size} entries</div>
          </div>
        ))}
      </div>
    </div>
  );
}