import { useEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, WheelEvent as ReactWheelEvent } from 'react';
import { Check, Copy, Maximize2, Minus, Plus, RotateCcw, X } from 'lucide-react';
import { NODE_STYLE_META, REL_LABEL_KO, RESEARCH_QUERIES } from '../data/researchContent';
import { formatKrw, getPresetSubgraph } from '../data/parseNeo4j';
import type {
  GraphNode,
  GraphRelationship,
  NodeLabel,
  ParsedGraph,
  QueryPresetId,
} from '../types/ontology';

interface GraphExplorerViewProps {
  graph: ParsedGraph;
  activePreset: QueryPresetId;
  onChangePreset: (preset: QueryPresetId) => void;
  focusNodeId: string | null;
  onClearFocusNode: () => void;
}

type LayoutMode = 'layered' | 'radial';

interface Point {
  x: number;
  y: number;
}

const CANVAS_W = 1040;
const CANVAS_H = 620;

const LAYER_ORDER: Record<NodeLabel, number> = {
  Company: 0,
  Show: 1,
  Venue: 2,
  PriceTier: 2,
  Deal: 3,
};

function computeInitialPositions(graph: ParsedGraph, mode: LayoutMode): Record<string, Point> {
  const pos: Record<string, Point> = {};

  if (mode === 'layered') {
    const companies = graph.nodes.filter((n) => n.label === 'Company').sort((a, b) => a.gid.localeCompare(b.gid));
    const shows = graph.nodes.filter((n) => n.label === 'Show').sort((a, b) => a.gid.localeCompare(b.gid));
    const venues = graph.nodes.filter((n) => n.label === 'Venue').sort((a, b) => a.gid.localeCompare(b.gid));
    const tiers = graph.nodes.filter((n) => n.label === 'PriceTier').sort((a, b) => a.gid.localeCompare(b.gid));
    const deals = graph.nodes.filter((n) => n.label === 'Deal').sort((a, b) => a.gid.localeCompare(b.gid));

    const placeCol = (list: GraphNode[], x: number, yStart: number, yEnd: number) => {
      const span = yEnd - yStart;
      list.forEach((n, idx) => {
        const y = list.length === 1 ? (yStart + yEnd) / 2 : yStart + (span * idx) / (list.length - 1);
        pos[n.id] = { x, y };
      });
    };

    placeCol(companies, 115, 130, 490);
    placeCol(shows, 345, 92, 528);
    placeCol(venues, 610, 82, 268);
    placeCol(tiers, 610, 345, 535);
    placeCol(deals, 895, 84, 536);

    return pos;
  }

  // Radial layout: Shows in inner ring, other classes arranged cleanly in outer sector arcs
  const cx = CANVAS_W / 2;
  const cy = CANVAS_H / 2;
  const shows = graph.nodes.filter((n) => n.label === 'Show').sort((a, b) => a.gid.localeCompare(b.gid));
  const companies = graph.nodes.filter((n) => n.label === 'Company').sort((a, b) => a.gid.localeCompare(b.gid));
  const venues = graph.nodes.filter((n) => n.label === 'Venue').sort((a, b) => a.gid.localeCompare(b.gid));
  const tiers = graph.nodes.filter((n) => n.label === 'PriceTier').sort((a, b) => a.gid.localeCompare(b.gid));
  const deals = graph.nodes.filter((n) => n.label === 'Deal').sort((a, b) => a.gid.localeCompare(b.gid));

  shows.forEach((n, i) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * i) / shows.length;
    pos[n.id] = { x: cx + Math.cos(angle) * 118, y: cy + Math.sin(angle) * 100 };
  });

  const placeArc = (list: GraphNode[], rx: number, ry: number, startDeg: number, endDeg: number) => {
    list.forEach((n, i) => {
      const t = list.length === 1 ? 0.5 : i / (list.length - 1);
      const rad = ((startDeg + (endDeg - startDeg) * t) * Math.PI) / 180;
      pos[n.id] = { x: cx + Math.cos(rad) * rx, y: cy + Math.sin(rad) * ry };
    });
  };

  placeArc(companies, 355, 250, 150, 210);
  placeArc(venues, 360, 248, -135, -50);
  placeArc(deals, 385, 245, -25, 55);
  placeArc(tiers, 340, 248, 80, 130);

  return pos;
}

function getEdgeLabelText(rel: GraphRelationship, showValues: boolean): string {
  if (!showValues) return '';
  if (rel.type === 'HAS_PRICE_TIER' && rel.properties.price !== undefined) {
    return `${(Number(rel.properties.price) / 1000).toLocaleString('ko-KR')}천`;
  }
  if (rel.type === 'OFFERS_DEAL' && rel.properties.rate !== undefined) {
    return `${rel.properties.rate}%`;
  }
  return '';
}

function buildCypherForNode(node: GraphNode): string {
  return `MATCH (n:${node.label} {gid: '${node.gid}'})\nOPTIONAL MATCH (n)-[r]-(m)\nRETURN n, r, m;`;
}

export function GraphExplorerView({
  graph,
  activePreset,
  onChangePreset,
  focusNodeId,
  onClearFocusNode,
}: GraphExplorerViewProps) {
  const [layoutMode, setLayoutMode] = useState<LayoutMode>('layered');
  const [positions, setPositions] = useState<Record<string, Point>>(() =>
    computeInitialPositions(graph, 'layered'),
  );
  const [visibleClasses, setVisibleClasses] = useState<Record<NodeLabel, boolean>>({
    Company: true,
    Show: true,
    Venue: true,
    PriceTier: true,
    Deal: true,
  });
  const [showEdgeValues, setShowEdgeValues] = useState(true);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [selectedRelId, setSelectedRelId] = useState<string | null>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<Point>({ x: 0, y: 0 });
  const [copiedCypher, setCopiedCypher] = useState(false);

  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragState = useRef<{
    type: 'node' | 'pan';
    nodeId?: string;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    if (focusNodeId && graph.nodeById[focusNodeId]) {
      setSelectedNodeId(focusNodeId);
      setSelectedRelId(null);
      onClearFocusNode();
    }
  }, [focusNodeId, graph.nodeById, onClearFocusNode]);

  const presetSubgraph = useMemo(
    () => getPresetSubgraph(graph, activePreset),
    [graph, activePreset],
  );

  const activeQueryMeta = useMemo(
    () => RESEARCH_QUERIES.find((q) => q.id === activePreset) ?? null,
    [activePreset],
  );

  const handleSwitchLayout = (mode: LayoutMode) => {
    setLayoutMode(mode);
    setPositions(computeInitialPositions(graph, mode));
    setPan({ x: 0, y: 0 });
    setZoom(1);
  };

  const handleResetView = () => {
    setPositions(computeInitialPositions(graph, layoutMode));
    setPan({ x: 0, y: 0 });
    setZoom(1);
    setSelectedNodeId(null);
    setSelectedRelId(null);
    setVisibleClasses({ Company: true, Show: true, Venue: true, PriceTier: true, Deal: true });
    onChangePreset('all');
  };

  const toggleClass = (label: NodeLabel) => {
    setVisibleClasses((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const focusAnchorId = hoveredNodeId ?? selectedNodeId;

  const egoNeighborSet = useMemo(() => {
    if (!focusAnchorId) return null;
    const nodes = new Set<string>([focusAnchorId]);
    const rels = new Set<string>();
    graph.relationships.forEach((r) => {
      if (r.startId === focusAnchorId || r.endId === focusAnchorId) {
        nodes.add(r.startId);
        nodes.add(r.endId);
        rels.add(r.id);
      }
    });
    return { nodes, rels };
  }, [focusAnchorId, graph.relationships]);

  const selectedNode = selectedNodeId ? graph.nodeById[selectedNodeId] ?? null : null;
  const selectedRel = selectedRelId
    ? graph.relationships.find((r) => r.id === selectedRelId) ?? null
    : null;

  const selectedNodeConnections = useMemo(() => {
    if (!selectedNode) return [];
    return graph.relationships
      .filter((r) => r.startId === selectedNode.id || r.endId === selectedNode.id)
      .map((r) => {
        const isOutgoing = r.startId === selectedNode.id;
        const otherId = isOutgoing ? r.endId : r.startId;
        const otherNode = graph.nodeById[otherId];
        return {
          rel: r,
          isOutgoing,
          otherNode,
        };
      })
      .filter((item) => Boolean(item.otherNode));
  }, [selectedNode, graph]);

  const handleSvgPointerDown = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (e.target === svgRef.current || (e.target as Element).getAttribute('data-bg') === 'true') {
      setSelectedNodeId(null);
      setSelectedRelId(null);
      dragState.current = {
        type: 'pan',
        startClientX: e.clientX,
        startClientY: e.clientY,
        originX: pan.x,
        originY: pan.y,
      };
      e.currentTarget.setPointerCapture(e.pointerId);
    }
  };

  const handleNodePointerDown = (e: ReactPointerEvent<SVGGElement>, nodeId: string) => {
    e.stopPropagation();
    const p = positions[nodeId] ?? { x: 0, y: 0 };
    dragState.current = {
      type: 'node',
      nodeId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: p.x,
      originY: p.y,
    };
    setSelectedNodeId(nodeId);
    setSelectedRelId(null);
    svgRef.current?.setPointerCapture(e.pointerId);
  };

  const handleSvgPointerMove = (e: ReactPointerEvent<SVGSVGElement>) => {
    const drag = dragState.current;
    if (!drag || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const scaleX = CANVAS_W / rect.width;
    const scaleY = CANVAS_H / rect.height;
    const dx = ((e.clientX - drag.startClientX) * scaleX) / zoom;
    const dy = ((e.clientY - drag.startClientY) * scaleY) / zoom;

    if (drag.type === 'pan') {
      setPan({
        x: drag.originX + dx * zoom,
        y: drag.originY + dy * zoom,
      });
    } else if (drag.type === 'node' && drag.nodeId) {
      const targetId = drag.nodeId;
      setPositions((prev) => ({
        ...prev,
        [targetId]: {
          x: Math.max(60, Math.min(CANVAS_W - 60, drag.originX + dx)),
          y: Math.max(40, Math.min(CANVAS_H - 40, drag.originY + dy)),
        },
      }));
    }
  };

  const handleSvgPointerUp = () => {
    dragState.current = null;
  };

  const handleWheel = (e: ReactWheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((z) => Math.max(0.65, Math.min(1.85, Number((z + delta).toFixed(2)))));
  };

  const handleCopySnippet = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCypher(true);
      window.setTimeout(() => setCopiedCypher(false), 1600);
    } catch {
      // Clipboard may be unavailable inside restricted iframes
    }
  };

  const presetTabs: Array<{ id: QueryPresetId; label: string }> = [
    { id: 'all', label: '전체 그래프' },
    { id: 'q1', label: '질의 1 · 중극장' },
    { id: 'q2', label: '질의 2 · 정책 조합' },
    { id: 'q3', label: '질의 3 · 등급제 비교' },
    { id: 'q4', label: '질의 4 · 제작사 전략' },
    { id: 'q5', label: '질의 5 · 누락 검증' },
  ];

  const isEdgeHighlighted = (rel: GraphRelationship): boolean => {
    const inPreset = presetSubgraph.relIds.has(rel.id);
    if (!inPreset) return false;
    if (selectedRelId === rel.id) return true;
    if (egoNeighborSet) return egoNeighborSet.rels.has(rel.id);
    return true;
  };

  const isNodeHighlighted = (node: GraphNode): boolean => {
    const inPreset = presetSubgraph.nodeIds.has(node.id);
    if (!inPreset) return false;
    if (egoNeighborSet) return egoNeighborSet.nodes.has(node.id);
    return true;
  };

  return (
    <div className="mx-auto max-w-[1360px] px-5 py-8 sm:px-8 sm:py-10">
      {/* Header row */}
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-line)] pb-5 lg:flex-row lg:items-end">
        <div>
          <div className="text-xs font-medium text-[var(--color-ink-muted)]">인터랙티브 탐색</div>
          <h1 className="mt-1 font-serif text-2xl font-semibold text-[var(--color-ink)] sm:text-[28px]">
            지식그래프 스튜디오
          </h1>
        </div>
        <p className="text-xs leading-relaxed text-[var(--color-ink-muted)]">
          노드를 클릭해 연결 관계를 확인하거나 드래그하여 위치를 조정할 수 있습니다.
        </p>
      </div>

      {/* Query Preset Bar */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="질의 프리셋"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--color-surface-muted)] p-1"
        >
          {presetTabs.map((tab) => {
            const active = activePreset === tab.id;
            return (
              <button
                key={tab.id}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => {
                  onChangePreset(tab.id);
                  setSelectedRelId(null);
                }}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                    : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-md border border-[var(--color-line)] bg-[var(--color-surface)] p-0.5">
            <button
              type="button"
              onClick={() => handleSwitchLayout('layered')}
              className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                layoutMode === 'layered'
                  ? 'bg-[var(--color-ink)] text-white'
                  : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
              }`}
            >
              계층형
            </button>
            <button
              type="button"
              onClick={() => handleSwitchLayout('radial')}
              className={`cursor-pointer rounded px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                layoutMode === 'radial'
                  ? 'bg-[var(--color-ink)] text-white'
                  : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
              }`}
            >
              방사형
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowEdgeValues((v) => !v)}
            className={`cursor-pointer rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              showEdgeValues
                ? 'border-[var(--color-ink)] bg-[var(--color-ink)] text-white'
                : 'border-[var(--color-line-strong)] bg-[var(--color-surface)] text-[var(--color-ink-secondary)]'
            }`}
          >
            가격·할인율 표시
          </button>
        </div>
      </div>

      {/* Active Query Summary Banner (when preset != all) */}
      {activeQueryMeta && (
        <div className="mt-4 flex flex-col justify-between gap-2 border-y border-[var(--color-line)] py-3 text-xs sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="font-mono font-medium text-[var(--color-show)]">
              {activeQueryMeta.index}
            </span>
            <span className="text-[var(--color-ink)]">{activeQueryMeta.title}</span>
          </div>
          {activeQueryMeta.isMissingDataCase && (
            <span className="font-medium text-[var(--color-show)] whitespace-nowrap shrink-0">
              회색도시_2025 미수록 (점선 표시)
            </span>
          )}
        </div>
      )}

      {/* Main Split: Canvas + Inspector */}
      <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Canvas */}
        <div className="lg:col-span-8 xl:col-span-9">
          <div className="relative overflow-hidden rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]">
            {/* Top overlay bar for class filters */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--color-line)] bg-[var(--color-paper)] px-4 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                {(['Company', 'Show', 'Venue', 'PriceTier', 'Deal'] as NodeLabel[]).map((label) => {
                  const meta = NODE_STYLE_META[label];
                  const enabled = visibleClasses[label];
                  return (
                    <button
                      key={label}
                      type="button"
                      onClick={() => toggleClass(label)}
                      className={`inline-flex cursor-pointer items-center gap-1.5 rounded px-2 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-opacity ${
                        enabled
                          ? 'text-[var(--color-ink)] opacity-100 hover:bg-[var(--color-surface-muted)]'
                          : 'text-[var(--color-ink-muted)] line-through opacity-45 hover:opacity-70'
                      }`}
                    >
                      <span
                        className="inline-block h-2.5 w-2.5 rounded-[2px]"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span>{meta.labelKo}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.65, Number((z - 0.15).toFixed(2))))}
                  aria-label="축소"
                  className="cursor-pointer rounded p-1.5 text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-muted)]"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-11 text-center font-mono text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.85, Number((z + 0.15).toFixed(2))))}
                  aria-label="확대"
                  className="cursor-pointer rounded p-1.5 text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-muted)]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setZoom(1);
                    setPan({ x: 0, y: 0 });
                  }}
                  aria-label="화면 맞춤"
                  title="화면 맞춤"
                  className="cursor-pointer rounded p-1.5 text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-muted)]"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleResetView}
                  aria-label="초기화"
                  title="초기화"
                  className="cursor-pointer rounded p-1.5 text-[var(--color-ink-secondary)] hover:bg-[var(--color-surface-muted)]"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Interactive SVG */}
            <svg
              ref={svgRef}
              viewBox={`0 0 ${CANVAS_W} ${CANVAS_H}`}
              onPointerDown={handleSvgPointerDown}
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
              onPointerLeave={handleSvgPointerUp}
              onWheel={handleWheel}
              className="block h-[500px] w-full cursor-grab select-none active:cursor-grabbing sm:h-[580px]"
              role="application"
              aria-label="중소극장 뮤지컬 Neo4j 지식그래프 캔버스"
            >
              <defs>
                <marker
                  id="arrow-default"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#9E998F" />
                </marker>
                <marker
                  id="arrow-active"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5.5"
                  markerHeight="5.5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill="#181715" />
                </marker>
              </defs>

              <rect data-bg="true" x={0} y={0} width={CANVAS_W} height={CANVAS_H} fill="#FFFFFF" />

              {/* Subtle dot grid */}
              <g data-bg="true" transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
                {layoutMode === 'layered' && (
                  <g data-bg="true" className="pointer-events-none">
                    <text x={115} y={36} textAnchor="middle" className="fill-[#75726B] text-[11px] font-medium">
                      제작사 (Company)
                    </text>
                    <text x={345} y={36} textAnchor="middle" className="fill-[#75726B] text-[11px] font-medium">
                      작품 (Show)
                    </text>
                    <text x={610} y={36} textAnchor="middle" className="fill-[#75726B] text-[11px] font-medium">
                      공연장 (Venue)
                    </text>
                    <text x={610} y={310} textAnchor="middle" className="fill-[#75726B] text-[11px] font-medium">
                      객석등급 (PriceTier)
                    </text>
                    <text x={895} y={36} textAnchor="middle" className="fill-[#75726B] text-[11px] font-medium">
                      가격정책 (Deal)
                    </text>
                    <line x1={230} y1={52} x2={230} y2={585} stroke="#EFECE5" strokeDasharray="3 4" />
                    <line x1={478} y1={52} x2={478} y2={585} stroke="#EFECE5" strokeDasharray="3 4" />
                    <line x1={748} y1={52} x2={748} y2={585} stroke="#EFECE5" strokeDasharray="3 4" />
                  </g>
                )}

                {/* Edges */}
                {graph.relationships.map((rel) => {
                  const sNode = graph.nodeById[rel.startId];
                  const tNode = graph.nodeById[rel.endId];
                  if (!sNode || !tNode) return null;
                  if (!visibleClasses[sNode.label] || !visibleClasses[tNode.label]) return null;

                  const s = positions[rel.startId];
                  const t = positions[rel.endId];
                  if (!s || !t) return null;

                  const highlighted = isEdgeHighlighted(rel);
                  const strokeColor =
                    rel.type === 'PRODUCED'
                      ? '#2D6A4F'
                      : rel.type === 'STAGED_AT'
                        ? '#2B4C7E'
                        : rel.type === 'HAS_PRICE_TIER'
                          ? '#9C6B1E'
                          : '#6B4C6E';

                  const nodeHalfW = (n: GraphNode) => (n.label === 'Show' ? 66 : 62);
                  let x1 = s.x;
                  let y1 = s.y;
                  let x2 = t.x;
                  let y2 = t.y;
                  let d = '';
                  let midX = (x1 + x2) / 2;
                  let midY = (y1 + y2) / 2;

                  if (layoutMode === 'layered') {
                    const goingRight = LAYER_ORDER[sNode.label] <= LAYER_ORDER[tNode.label];
                    if (goingRight) {
                      x1 = s.x + nodeHalfW(sNode);
                      x2 = t.x - nodeHalfW(tNode);
                    } else {
                      x1 = s.x - nodeHalfW(sNode);
                      x2 = t.x + nodeHalfW(tNode);
                    }
                    const cxOffset = Math.max(48, Math.abs(x2 - x1) * 0.42);
                    const c1x = goingRight ? x1 + cxOffset : x1 - cxOffset;
                    const c2x = goingRight ? x2 - cxOffset : x2 + cxOffset;
                    d = `M ${x1} ${y1} C ${c1x} ${y1}, ${c2x} ${y2}, ${x2} ${y2}`;
                    // Cubic bezier midpoint at t=0.5
                    midX = 0.125 * x1 + 0.375 * c1x + 0.375 * c2x + 0.125 * x2;
                    midY = 0.125 * y1 + 0.375 * y1 + 0.375 * y2 + 0.125 * y2;
                    // Nudge slightly for HAS_PRICE_TIER and OFFERS_DEAL readability
                    if (rel.type === 'HAS_PRICE_TIER') {
                      midX = x1 * 0.35 + x2 * 0.65;
                      midY = y1 * 0.35 + y2 * 0.65;
                    } else if (rel.type === 'OFFERS_DEAL') {
                      midX = x1 * 0.25 + x2 * 0.75;
                      midY = y1 * 0.25 + y2 * 0.75;
                    }
                  } else {
                    const angle = Math.atan2(y2 - y1, x2 - x1);
                    x1 = s.x + Math.cos(angle) * 42;
                    y1 = s.y + Math.sin(angle) * 20;
                    x2 = t.x - Math.cos(angle) * 44;
                    y2 = t.y - Math.sin(angle) * 20;
                    d = `M ${x1} ${y1} L ${x2} ${y2}`;
                    midX = (x1 + x2) / 2;
                    midY = (y1 + y2) / 2;
                  }

                  const valueLabel = getEdgeLabelText(rel, showEdgeValues);
                  const shouldShowLabel =
                    valueLabel &&
                    (highlighted || !focusAnchorId) &&
                    (focusAnchorId ? egoNeighborSet?.rels.has(rel.id) : activePreset !== 'all' || showEdgeValues);

                  return (
                    <g
                      key={rel.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedRelId(rel.id);
                        setSelectedNodeId(null);
                      }}
                      className="cursor-pointer"
                    >
                      <path d={d} fill="none" stroke="transparent" strokeWidth={10} />
                      <path
                        d={d}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={highlighted && (focusAnchorId || selectedRelId === rel.id) ? 2.2 : highlighted ? 1.45 : 1}
                        strokeOpacity={highlighted ? (focusAnchorId ? 0.92 : 0.52) : 0.08}
                        markerEnd={highlighted ? 'url(#arrow-active)' : undefined}
                        className="transition-opacity duration-150"
                      />
                      {shouldShowLabel && highlighted && (
                        <g transform={`translate(${midX}, ${midY})`}>
                          <rect
                            x={-18}
                            y={-8}
                            width={36}
                            height={16}
                            rx={3}
                            fill="#FFFFFF"
                            stroke={strokeColor}
                            strokeOpacity={0.35}
                            strokeWidth={0.8}
                          />
                          <text
                            textAnchor="middle"
                            dominantBaseline="central"
                            className="font-mono text-[9.5px] font-medium"
                            fill={strokeColor}
                          >
                            {valueLabel}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}

                {/* Query 5 Missing Node Visualization */}
                {activePreset === 'q5' && visibleClasses.Show && (
                  <g transform={`translate(345, 574)`}>
                    <line
                      x1={68}
                      y1={0}
                      x2={505}
                      y2={-38}
                      stroke="#9E2A2B"
                      strokeWidth={1.2}
                      strokeDasharray="4 4"
                      strokeOpacity={0.45}
                    />
                    <rect
                      x={-72}
                      y={-21}
                      width={144}
                      height={42}
                      rx={5}
                      fill="#FDF6F6"
                      stroke="#9E2A2B"
                      strokeWidth={1.4}
                      strokeDasharray="5 3"
                    />
                    <text
                      textAnchor="middle"
                      y={-4}
                      className="text-[11px] font-semibold"
                      fill="#9E2A2B"
                    >
                      회색도시_2025 (누락)
                    </text>
                    <text
                      textAnchor="middle"
                      y={11}
                      className="text-[9.5px]"
                      fill="#75726B"
                    >
                      라이선스 초연 · 비교 대상
                    </text>
                  </g>
                )}

                {/* Nodes */}
                {graph.nodes.map((node) => {
                  if (!visibleClasses[node.label]) return null;
                  const p = positions[node.id];
                  if (!p) return null;
                  const meta = NODE_STYLE_META[node.label];
                  const highlighted = isNodeHighlighted(node);
                  const isSelected = selectedNodeId === node.id;
                  const isShow = node.label === 'Show';
                  const w = isShow ? 132 : 124;
                  const h = isShow ? 50 : 40;

                  const subText =
                    node.label === 'Show'
                      ? `${node.properties.type} · ${node.properties.pricing} · ${node.properties.occupancy}%`
                      : node.label === 'Venue'
                        ? `${node.properties.size} · ${node.properties.seats}석`
                        : node.label === 'Company'
                          ? String(node.properties.style ?? '')
                          : node.label === 'Deal'
                            ? String(node.properties.type ?? '')
                            : node.gid;

                  const displayName = node.name.replace(/_2025$/, '');

                  return (
                    <g
                      key={node.id}
                      transform={`translate(${p.x}, ${p.y})`}
                      onPointerDown={(e) => handleNodePointerDown(e, node.id)}
                      onPointerEnter={() => setHoveredNodeId(node.id)}
                      onPointerLeave={() => setHoveredNodeId(null)}
                      style={{ opacity: highlighted ? 1 : 0.16 }}
                      className="cursor-pointer transition-opacity duration-150"
                    >
                      <rect
                        x={-w / 2}
                        y={-h / 2}
                        width={w}
                        height={h}
                        rx={5}
                        fill={isSelected ? meta.softBg : '#FFFFFF'}
                        stroke={isSelected ? meta.color : highlighted ? meta.border : '#E6E3DC'}
                        strokeWidth={isSelected ? 2 : 1.25}
                      />
                      <text
                        x={0}
                        y={isShow ? -6 : -5}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="text-[11.5px] font-semibold"
                        fill="#181715"
                      >
                        {displayName}
                      </text>
                      <text
                        x={0}
                        y={isShow ? 11 : 10}
                        textAnchor="middle"
                        dominantBaseline="central"
                        className="text-[9.5px]"
                        fill="#75726B"
                      >
                        {subText}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </div>
        </div>

        {/* Right Inspector Panel */}
        <aside className="lg:col-span-4 xl:col-span-3">
          <div className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-5">
            {selectedNode ? (
              <div>
                <div className="flex items-start justify-between gap-2 border-b border-[var(--color-line)] pb-3">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs text-[var(--color-ink-muted)]">
                      <span
                        className="inline-block h-2 w-2 rounded-[2px]"
                        style={{ backgroundColor: NODE_STYLE_META[selectedNode.label].color }}
                      />
                      <span>{NODE_STYLE_META[selectedNode.label].labelKo}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">{selectedNode.gid}</span>
                    </div>
                    <h2 className="mt-1.5 font-serif text-lg font-semibold text-[var(--color-ink)]">
                      {selectedNode.name}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedNodeId(null)}
                    aria-label="선택 해제"
                    className="cursor-pointer rounded p-1 text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)] hover:text-[var(--color-ink)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {selectedNode.properties.desc && (
                  <p className="mt-3 text-xs leading-relaxed text-[var(--color-ink-secondary)]">
                    {String(selectedNode.properties.desc)}
                  </p>
                )}

                {/* Properties definition list */}
                <dl className="mt-4 divide-y divide-[var(--color-line)] border-y border-[var(--color-line)] text-xs">
                  {Object.entries(selectedNode.properties)
                    .filter(([k]) => !['desc', 'name', 'gid', 'class', 'source'].includes(k))
                    .map(([k, v]) => {
                      const labelMap: Record<string, string> = {
                        year: '시즌 연도',
                        occupancy: '객석점유율',
                        maxPrice: '최고 정가',
                        type: '유형',
                        pricing: '가격제',
                        rerun: '재공연 여부',
                        style: '제작 성향',
                        size: '극장 규모',
                        region: '지역',
                        seats: '실질 좌석수',
                      };
                      const formattedVal =
                        k === 'occupancy'
                          ? `${v}%`
                          : k === 'maxPrice'
                            ? formatKrw(Number(v))
                            : k === 'seats'
                              ? `${v}석`
                              : k === 'rerun'
                                ? v === 'Y'
                                  ? '재공연 (Y)'
                                  : '초연 (N)'
                                : String(v);
                      return (
                        <div key={k} className="flex items-center justify-between gap-2 py-2">
                          <dt className="text-[var(--color-ink-muted)]">{labelMap[k] ?? k}</dt>
                          <dd className="font-medium text-[var(--color-ink)] tabular-nums">
                            {formattedVal}
                          </dd>
                        </div>
                      );
                    })}
                </dl>

                {/* Connected relationships */}
                <div className="mt-4">
                  <div className="text-xs font-medium text-[var(--color-ink-muted)]">
                    연결된 관계 ({selectedNodeConnections.length}건)
                  </div>
                  <ul className="mt-2 divide-y divide-[var(--color-line)]">
                    {selectedNodeConnections.map(({ rel, isOutgoing, otherNode }) => {
                      const extra =
                        rel.properties.price !== undefined
                          ? formatKrw(Number(rel.properties.price))
                          : rel.properties.rate !== undefined
                            ? `할인 ${rel.properties.rate}%`
                            : null;
                      return (
                        <li key={rel.id} className="py-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedNodeId(otherNode.id);
                              setSelectedRelId(null);
                            }}
                            className="flex w-full cursor-pointer items-start justify-between gap-2 text-left text-xs transition-opacity hover:opacity-75"
                          >
                            <div className="min-w-0">
                              <div className="text-[11px] text-[var(--color-ink-muted)]">
                                {REL_LABEL_KO[rel.type]} {isOutgoing ? '→' : '←'}
                              </div>
                              <div className="truncate font-medium text-[var(--color-ink)]">
                                {otherNode.name.replace(/_2025$/, '')}
                              </div>
                            </div>
                            {extra && (
                              <span className="font-mono text-[11px] text-[var(--color-ink-secondary)] whitespace-nowrap shrink-0 tabular-nums">
                                {extra}
                              </span>
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Cypher copy snippet */}
                <div className="mt-4 border-t border-[var(--color-line)] pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-[var(--color-ink-muted)]">
                      Cypher 조회
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopySnippet(buildCypherForNode(selectedNode))}
                      className="inline-flex cursor-pointer items-center gap-1 text-[11px] text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]"
                    >
                      {copiedCypher ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>{copiedCypher ? '복사됨' : '복사'}</span>
                    </button>
                  </div>
                  <pre className="mt-2 overflow-x-auto rounded bg-[var(--color-surface-muted)] p-2.5 font-mono text-[10.5px] leading-relaxed text-[var(--color-ink-secondary)]">
                    {buildCypherForNode(selectedNode)}
                  </pre>
                </div>
              </div>
            ) : selectedRel ? (
              <div>
                <div className="flex items-start justify-between gap-2 border-b border-[var(--color-line)] pb-3">
                  <div>
                    <div className="text-xs text-[var(--color-ink-muted)]">관계 상세</div>
                    <h2 className="mt-1 font-mono text-sm font-semibold text-[var(--color-ink)]">
                      {selectedRel.type}
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedRelId(null)}
                    aria-label="선택 해제"
                    className="cursor-pointer rounded p-1 text-[var(--color-ink-muted)] hover:bg-[var(--color-surface-muted)]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <dl className="mt-3 divide-y divide-[var(--color-line)] text-xs">
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[var(--color-ink-muted)]">시작 노드</dt>
                    <dd className="font-medium text-[var(--color-ink)]">{selectedRel.startName}</dd>
                  </div>
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[var(--color-ink-muted)]">도착 노드</dt>
                    <dd className="font-medium text-[var(--color-ink)]">{selectedRel.endName}</dd>
                  </div>
                  {selectedRel.properties.price !== undefined && (
                    <div className="flex justify-between gap-2 py-2">
                      <dt className="text-[var(--color-ink-muted)]">정가 (price)</dt>
                      <dd className="font-mono font-medium text-[var(--color-ink)] tabular-nums">
                        {formatKrw(Number(selectedRel.properties.price))}
                      </dd>
                    </div>
                  )}
                  {selectedRel.properties.rate !== undefined && (
                    <div className="flex justify-between gap-2 py-2">
                      <dt className="text-[var(--color-ink-muted)]">할인율 (rate)</dt>
                      <dd className="font-mono font-medium text-[var(--color-ink)] tabular-nums">
                        {selectedRel.properties.rate}%
                      </dd>
                    </div>
                  )}
                  <div className="flex justify-between gap-2 py-2">
                    <dt className="text-[var(--color-ink-muted)]">내부 ID</dt>
                    <dd className="truncate font-mono text-[11px] text-[var(--color-ink-muted)]">
                      {selectedRel.id}
                    </dd>
                  </div>
                </dl>
              </div>
            ) : (
              <div>
                <h2 className="font-serif text-base font-semibold text-[var(--color-ink)]">
                  노드·관계 탐색 안내
                </h2>
                <p className="mt-2.5 text-xs leading-relaxed text-[var(--color-ink-secondary)]">
                  캔버스의 노드를 클릭하면 속성 정보와 직접 연결된 제작사·공연장·객석등급·가격정책이
                  이곳에 표시됩니다. 관계선 위의 수치(천원·할인율)를 클릭해도 관계 속성을 확인할 수
                  있습니다.
                </p>

                <div className="mt-5 border-t border-[var(--color-line)] pt-4">
                  <div className="text-xs font-medium text-[var(--color-ink-muted)]">
                    빠른 작품 선택
                  </div>
                  <div className="mt-2 divide-y divide-[var(--color-line)]">
                    {graph.shows.map((s) => (
                      <button
                        key={s.gid}
                        type="button"
                        onClick={() => setSelectedNodeId(s.node.id)}
                        className="flex w-full cursor-pointer items-center justify-between py-2 text-left text-xs transition-colors hover:text-[var(--color-show)]"
                      >
                        <span className="font-medium text-[var(--color-ink)]">{s.displayName}</span>
                        <span className="font-mono text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                          {s.occupancy}%
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
