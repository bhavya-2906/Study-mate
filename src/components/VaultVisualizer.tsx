import React, { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { X, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface Node extends d3.SimulationNodeDatum {
  id: string;
  label: string;
  group: number;
}

interface Link extends d3.SimulationLinkDatum<Node> {
  source: string | Node;
  target: string | Node;
}

interface VaultVisualizerProps {
  data: {
    nodes: Node[];
    links: Link[];
  };
  onClose: () => void;
  title: string;
}

const VaultVisualizer: React.FC<VaultVisualizerProps> = ({ data, onClose, title }) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!svgRef.current || !data.nodes.length) return;

    const width = window.innerWidth;
    const height = window.innerHeight;

    const svg = d3.select(svgRef.current)
      .attr('viewBox', [0, 0, width, height]);

    svg.selectAll('*').remove();

    const g = svg.append('g');

    // Zoom setup
    const zoom = d3.zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.1, 8])
      .on('zoom', (event) => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom as any);

    // Deep clone data to avoid simulation issues with React state
    const nodes = data.nodes.map(d => ({ ...d }));
    const links = data.links.map(d => ({ ...d }));

    const simulation = d3.forceSimulation<Node>(nodes)
      .force('link', d3.forceLink<Node, Link>(links).id(d => d.id).distance(150))
      .force('charge', d3.forceManyBody().strength(-1000))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('x', d3.forceX(width / 2).strength(0.1))
      .force('y', d3.forceY(height / 2).strength(0.1));

    const link = g.append('g')
      .attr('stroke', 'rgba(129, 140, 248, 0.2)')
      .attr('stroke-width', 2)
      .selectAll('line')
      .data(links)
      .join('line');

    const node = g.append('g')
      .selectAll('g')
      .data(nodes)
      .join('g')
      .call(drag(simulation) as any);

    // Shapes for nodes
    node.append('rect')
      .attr('rx', 12)
      .attr('ry', 12)
      .attr('x', d => -Math.max(60, d.label.length * 4))
      .attr('y', -20)
      .attr('width', d => Math.max(120, d.label.length * 4.5))
      .attr('height', 40)
      .attr('fill', d => {
        if (d.group === 0) return '#818cf8'; // Root
        if (d.group === 1) return '#4f46e5'; // Level 1
        if (d.group === 2) return '#312e81'; // Level 2
        return '#1e1b4b'; // Level 3+
      })
      .attr('stroke', 'rgba(255,255,255,0.1)')
      .attr('stroke-width', 1)
      .attr('class', 'filter drop-shadow-xl');

    node.append('text')
      .text(d => d.label)
      .attr('text-anchor', 'middle')
      .attr('dy', '.35em')
      .attr('fill', 'white')
      .style('font-size', d => {
        if (d.group === 0) return '14px';
        if (d.group === 1) return '11px';
        return '9px';
      })
      .style('font-weight', d => d.group === 0 ? '800' : '500')
      .style('pointer-events', 'none')
      .style('font-family', 'Inter, sans-serif')
      .style('text-transform', 'uppercase')
      .style('letter-spacing', '0.05em');

    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as Node).x!)
        .attr('y1', d => (d.source as Node).y!)
        .attr('x2', d => (d.target as Node).x!)
        .attr('y2', d => (d.target as Node).y!);

      node
        .attr('transform', d => `translate(${d.x},${d.y})`);
    });

    function drag(sim: d3.Simulation<Node, undefined>) {
      function dragstarted(event: any) {
        if (!event.active) sim.alphaTarget(0.3).restart();
        event.subject.fx = event.subject.x;
        event.subject.fy = event.subject.y;
      }

      function dragged(event: any) {
        event.subject.fx = event.x;
        event.subject.fy = event.y;
      }

      function dragended(event: any) {
        if (!event.active) sim.alphaTarget(0);
        event.subject.fx = null;
        event.subject.fy = null;
      }

      return d3.drag()
        .on('start', dragstarted)
        .on('drag', dragged)
        .on('end', dragended);
    }

    // Initial positioning
    const initialTransform = d3.zoomIdentity
      .translate(width / 2, height / 2)
      .scale(0.8)
      .translate(-width / 2, -height / 2);
    
    svg.call(zoom.transform as any, initialTransform);

    return () => {
      simulation.stop();
    };
  }, [data]);

  return (
    <motion.div 
      initial={{ x: '100%' }}
      animate={{ x: 0 }}
      exit={{ x: '100%' }}
      transition={{ type: 'spring', damping: 25, stiffness: 200 }}
      className="fixed inset-0 z-[100] bg-brand-bg flex flex-col"
    >
      {/* Header */}
      <div className="absolute top-0 left-0 right-0 p-8 flex items-center justify-between z-10 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-6">
          <button 
            onClick={onClose}
            className="flex items-center gap-3 px-5 py-3 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-2xl transition-all group shadow-2xl"
          >
            <X className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            <span className="text-[10px] font-black uppercase tracking-widest">Back to Vault</span>
          </button>
          <div className="space-y-1">
             <div className="flex items-center gap-3">
                <div className="w-1.5 h-1.5 rounded-full bg-brand-accent animate-pulse" />
                <span className="text-[10px] font-black text-brand-accent uppercase tracking-[0.4em] font-mono">Knowledge Synthesis Map</span>
             </div>
             <h1 className="text-3xl font-display font-black text-white tracking-tighter uppercase">{title}</h1>
          </div>
        </div>

        <div className="flex items-center gap-4 pointer-events-auto">
          <div className="flex bg-white/5 border border-white/10 rounded-xl p-1">
            <button 
                title="Zoom In"
                onClick={() => d3.select(svgRef.current).transition().call(d3.zoom().scaleBy as any, 1.3)}
                className="p-2 text-neutral-400 hover:text-white hover:bg-white/5 rounded-lg transition-all"
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            <button 
                title="Zoom Out"
                onClick={() => d3.select(svgRef.current).transition().call(d3.zoom().scaleBy as any, 0.7)}
                className="p-2 text-neutral-400 hover:text-white hover:bg-white/5 rounded-lg transition-all"
            >
              <ZoomOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <svg 
        ref={svgRef} 
        className="w-full h-full cursor-grab active:cursor-grabbing"
      />

      {/* Footer Info */}
      <div className="absolute bottom-8 left-1/2 -translate-x-1/2 px-6 py-3 bg-white/5 border border-white/10 rounded-full backdrop-blur-md pointer-events-none">
        <p className="text-[10px] font-black text-neutral-500 uppercase tracking-widest">
          Interactive Node System • Drag to organize • Scroll to zoom
        </p>
      </div>
    </motion.div>
  );
};

export default VaultVisualizer;
