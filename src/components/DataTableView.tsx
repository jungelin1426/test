import { useMemo, useState } from 'react';
import { ArrowUpDown, Download, Search } from 'lucide-react';
import { NODE_STYLE_META, REL_LABEL_KO, SCHEMA_RECONCILIATION } from '../data/researchContent';
import { formatKrw, nodesToCsv, relationshipsToCsv, triggerDownload } from '../data/parseNeo4j';
import type { GraphNode, NodeLabel, ParsedGraph } from '../types/ontology';

interface DataTableViewProps {
  graph: ParsedGraph;
  onInspectNode: (nodeId: string) => void;
}

type TableTab = 'nodes' | NodeLabel | 'edges';
type SortDir = 'asc' | 'desc';

export function DataTableView({ graph, onInspectNode }: DataTableViewProps) {
  const [activeTab, setActiveTab] = useState<TableTab>('nodes');
  const [query, setQuery] = useState('');
  const [sortKey, setSortKey] = useState<'gid' | 'name' | 'label'>('gid');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const classCounts = useMemo(() => {
    const counts: Record<NodeLabel, number> = {
      Show: 0,
      Company: 0,
      Venue: 0,
      PriceTier: 0,
      Deal: 0,
    };
    graph.nodes.forEach((n) => {
      counts[n.label] = (counts[n.label] ?? 0) + 1;
    });
    return counts;
  }, [graph.nodes]);

  const filteredNodes = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = graph.nodes.filter((n) => {
      if (activeTab !== 'nodes' && activeTab !== 'edges' && n.label !== activeTab) return false;
      if (!q) return true;
      return (
        n.gid.toLowerCase().includes(q) ||
        n.name.toLowerCase().includes(q) ||
        n.label.toLowerCase().includes(q) ||
        Object.values(n.properties).some((v) => String(v ?? '').toLowerCase().includes(q))
      );
    });
    return list.sort((a, b) => {
      const av = sortKey === 'gid' ? a.gid : sortKey === 'name' ? a.name : a.label;
      const bv = sortKey === 'gid' ? b.gid : sortKey === 'name' ? b.name : b.label;
      return sortDir === 'asc' ? av.localeCompare(bv, 'ko') : bv.localeCompare(av, 'ko');
    });
  }, [graph.nodes, activeTab, query, sortKey, sortDir]);

  const filteredEdges = useMemo(() => {
    const q = query.trim().toLowerCase();
    return graph.relationships.filter((r) => {
      if (!q) return true;
      return (
        r.startGid.toLowerCase().includes(q) ||
        r.endGid.toLowerCase().includes(q) ||
        r.startName.toLowerCase().includes(q) ||
        r.endName.toLowerCase().includes(q) ||
        r.type.toLowerCase().includes(q) ||
        String(r.properties.price ?? '').includes(q) ||
        String(r.properties.rate ?? '').includes(q)
      );
    });
  }, [graph.relationships, query]);

  const toggleSort = (key: 'gid' | 'name' | 'label') => {
    if (sortKey === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const handleExportCsv = () => {
    if (activeTab === 'edges') {
      triggerDownload('musical_edge_all.csv', relationshipsToCsv(filteredEdges), 'text/csv;charset=utf-8;');
    } else {
      triggerDownload('musical_nodes.csv', nodesToCsv(filteredNodes), 'text/csv;charset=utf-8;');
    }
  };

  const formatNodeSummary = (n: GraphNode): string => {
    if (n.label === 'Show') {
      return `${n.properties.type} · ${n.properties.pricing} · ${n.properties.rerun === 'Y' ? '재공연' : '초연'} · 최고 ${formatKrw(Number(n.properties.maxPrice))} · 점유율 ${n.properties.occupancy}%`;
    }
    if (n.label === 'Venue') {
      return `${n.properties.region} · ${n.properties.size} · ${n.properties.seats}석`;
    }
    if (n.label === 'Company') {
      return String(n.properties.style ?? '');
    }
    if (n.label === 'Deal') {
      return `유형: ${n.properties.type}`;
    }
    return String(n.properties.desc ?? '');
  };

  const tabs: Array<{ id: TableTab; label: string; count: number }> = [
    { id: 'nodes', label: '노드 전체', count: graph.nodes.length },
    { id: 'Show', label: 'Show', count: classCounts.Show },
    { id: 'Company', label: 'Company', count: classCounts.Company },
    { id: 'Venue', label: 'Venue', count: classCounts.Venue },
    { id: 'PriceTier', label: 'PriceTier', count: classCounts.PriceTier },
    { id: 'Deal', label: 'Deal', count: classCounts.Deal },
    { id: 'edges', label: '관계 (edge_all)', count: graph.relationships.length },
  ];

  return (
    <div className="mx-auto max-w-[1360px] px-5 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-line)] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-medium text-[var(--color-ink-muted)]">원본 레코드</div>
          <h1 className="mt-1 font-serif text-2xl font-semibold text-[var(--color-ink)] sm:text-[28px]">
            노드 및 관계 데이터 표
          </h1>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-4 py-2 text-xs font-medium text-[var(--color-ink)] whitespace-nowrap shrink-0 transition-colors hover:border-[var(--color-ink)]"
        >
          <Download className="h-3.5 w-3.5" />
          <span>현재 표 CSV 내려받기</span>
        </button>
      </div>

      {/* Tabs & Search */}
      <div className="mt-6 flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--color-surface-muted)] p-1">
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                  active
                    ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                    : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
                }`}
              >
                {tab.label} ({tab.count})
              </button>
            );
          })}
        </div>

        <label className="relative flex w-full items-center lg:w-72">
          <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--color-ink-muted)]" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="이름, GID, 속성 검색..."
            className="w-full rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] py-2 pr-3 pl-9 text-xs text-[var(--color-ink)] placeholder:text-[var(--color-ink-muted)] focus:border-[var(--color-ink)] focus:outline-none"
          />
        </label>
      </div>

      {/* Table Container */}
      <div className="mt-5 overflow-hidden rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]">
        {activeTab === 'edges' ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-line-strong)] bg-[var(--color-paper)] text-[var(--color-ink-muted)]">
                  <th className="px-4 py-3 font-medium">출발 ID</th>
                  <th className="px-4 py-3 font-medium">출발 노드</th>
                  <th className="px-4 py-3 font-medium">관계 (Relationship)</th>
                  <th className="px-4 py-3 font-medium">도착 ID</th>
                  <th className="px-4 py-3 font-medium">도착 노드</th>
                  <th className="px-4 py-3 text-right font-medium">속성 (price / rate)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {filteredEdges.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-xs text-[var(--color-ink-muted)]">
                      검색 조건과 일치하는 관계가 없습니다.
                    </td>
                  </tr>
                ) : (
                  filteredEdges.map((r) => (
                    <tr key={r.id} className="hover:bg-[var(--color-paper)]">
                      <td className="px-4 py-3 font-mono text-[11px] text-[var(--color-ink-muted)]">
                        {r.startGid}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onInspectNode(r.startId)}
                          className="cursor-pointer font-medium text-[var(--color-ink)] hover:text-[var(--color-show)]"
                        >
                          {r.startName}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono text-[11px] font-medium text-[var(--color-ink)]">
                          {r.type}
                        </span>
                        <span className="ml-2 text-[11px] text-[var(--color-ink-muted)]">
                          {REL_LABEL_KO[r.type]}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-[var(--color-ink-muted)]">
                        {r.endGid}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onInspectNode(r.endId)}
                          className="cursor-pointer font-medium text-[var(--color-ink)] hover:text-[var(--color-show)]"
                        >
                          {r.endName}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[11px] text-[var(--color-ink)] tabular-nums">
                        {r.properties.price !== undefined
                          ? `price: ${formatKrw(Number(r.properties.price))}`
                          : r.properties.rate !== undefined
                            ? `rate: ${r.properties.rate}%`
                            : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--color-line-strong)] bg-[var(--color-paper)] text-[var(--color-ink-muted)]">
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('gid')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--color-ink)]"
                    >
                      <span>GID</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('label')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--color-ink)]"
                    >
                      <span>클래스</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">
                    <button
                      type="button"
                      onClick={() => toggleSort('name')}
                      className="inline-flex cursor-pointer items-center gap-1 hover:text-[var(--color-ink)]"
                    >
                      <span>명칭</span>
                      <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-4 py-3 font-medium">핵심 속성 요약</th>
                  <th className="px-4 py-3 font-medium">설명</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--color-line)]">
                {filteredNodes.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-xs text-[var(--color-ink-muted)]">
                      검색 조건과 일치하는 노드가 없습니다.
                    </td>
                  </tr>
                ) : (
                  filteredNodes.map((n) => (
                    <tr key={n.id} className="hover:bg-[var(--color-paper)]">
                      <td className="px-4 py-3 font-mono text-[11px] font-medium text-[var(--color-ink-secondary)]">
                        {n.gid}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className="font-medium"
                          style={{ color: NODE_STYLE_META[n.label].color }}
                        >
                          {NODE_STYLE_META[n.label].labelKo}
                        </span>
                        <span className="ml-1.5 font-mono text-[10.5px] text-[var(--color-ink-muted)]">
                          {n.label}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onInspectNode(n.id)}
                          className="cursor-pointer font-semibold text-[var(--color-ink)] hover:text-[var(--color-show)]"
                        >
                          {n.name}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-[var(--color-ink-secondary)] tabular-nums">
                        {formatNodeSummary(n)}
                      </td>
                      <td className="px-4 py-3 text-[var(--color-ink-muted)]">
                        {String(n.properties.desc ?? '—')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Schema Reconciliation Notes */}
      <section className="mt-12 border-t border-[var(--color-line)] pt-8">
        <div className="text-xs font-medium text-[var(--color-ink-muted)]">데이터 정합성 메모</div>
        <h2 className="mt-1 font-serif text-xl font-semibold text-[var(--color-ink)]">
          초기 기획안 표와 실제 Neo4j JSON 스키마 비교
        </h2>
        <p className="mt-2 max-w-[68ch] text-xs leading-relaxed text-[var(--color-ink-secondary)]">
          학부생 온톨로지 실습 문서의 초기 설계표와 최종 내보낸 JSON 스냅샷 사이에 아래와 같은
          명칭 개선 및 범위 차이가 확인됩니다.
        </p>

        <div className="mt-4 overflow-x-auto rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)]">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--color-line-strong)] bg-[var(--color-paper)] text-[var(--color-ink-muted)]">
                <th className="px-4 py-3 font-medium">항목</th>
                <th className="px-4 py-3 font-medium">초기 기획안 표</th>
                <th className="px-4 py-3 font-medium">실제 JSON 스냅샷</th>
                <th className="px-4 py-3 font-medium">비고</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line)]">
              {SCHEMA_RECONCILIATION.map((row) => (
                <tr key={row.item}>
                  <td className="px-4 py-3 font-medium text-[var(--color-ink)]">{row.item}</td>
                  <td className="px-4 py-3 font-mono text-[11px] text-[var(--color-ink-muted)]">
                    {row.planDraft}
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] font-medium text-[var(--color-ink)]">
                    {row.actualJson}
                  </td>
                  <td className="px-4 py-3 text-[var(--color-ink-secondary)]">{row.note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
