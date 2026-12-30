import { useCallback, useEffect, useState } from 'react';
import { Header } from './components/Header';
import { OverviewView } from './components/OverviewView';
import { GraphExplorerView } from './components/GraphExplorerView';
import { QueryAnalysisView } from './components/QueryAnalysisView';
import { ComparisonView } from './components/ComparisonView';
import { DataTableView } from './components/DataTableView';
import { loadGraphData, triggerDownload } from './data/parseNeo4j';
import type { AppView, ParsedGraph, QueryPresetId } from './types/ontology';

export default function App() {
  const [graph, setGraph] = useState<ParsedGraph | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AppView>('overview');
  const [activePreset, setActivePreset] = useState<QueryPresetId>('all');
  const [focusNodeId, setFocusNodeId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    loadGraphData()
      .then((parsed) => {
        if (active) {
          setGraph(parsed);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (active) {
          setError(err instanceof Error ? err.message : '데이터를 불러오는 중 오류가 발생했습니다.');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const navigate = useCallback((view: AppView) => {
    setActiveView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const openQueryInGraph = useCallback((preset: QueryPresetId) => {
    setActivePreset(preset);
    setActiveView('graph');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const inspectNodeInGraph = useCallback((nodeId: string) => {
    setActivePreset('all');
    setFocusNodeId(nodeId);
    setActiveView('graph');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const clearFocusNode = useCallback(() => {
    setFocusNodeId(null);
  }, []);

  const handleDownloadJson = useCallback(() => {
    if (!graph) return;
    triggerDownload(
      'neo4j_musical_ontology_2025.json',
      graph.rawText,
      'application/json;charset=utf-8;',
    );
  }, [graph]);

  return (
    <div className="flex min-h-screen flex-col bg-[var(--color-paper)] text-[var(--color-ink)]">
      <Header
        activeView={activeView}
        onNavigate={navigate}
        onDownloadJson={handleDownloadJson}
        canDownload={Boolean(graph)}
      />

      <main className="flex-1">
        {loading && (
          <div className="mx-auto max-w-[1360px] px-5 py-16 sm:px-8">
            <div className="h-6 w-48 animate-pulse rounded bg-[var(--color-surface-muted)]" />
            <div className="mt-4 h-12 w-full max-w-xl animate-pulse rounded bg-[var(--color-surface-muted)]" />
            <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
              <div className="h-64 animate-pulse rounded-lg bg-[var(--color-surface-muted)] lg:col-span-6" />
              <div className="h-64 animate-pulse rounded-lg bg-[var(--color-surface-muted)] lg:col-span-6" />
            </div>
          </div>
        )}

        {!loading && error && (
          <div className="mx-auto max-w-xl px-5 py-24 text-center">
            <h1 className="font-serif text-xl font-semibold text-[var(--color-ink)]">
              데이터 파일을 읽을 수 없습니다
            </h1>
            <p className="mt-3 text-sm text-[var(--color-ink-secondary)]">{error}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 cursor-pointer rounded-md bg-[var(--color-ink)] px-4 py-2 text-xs font-medium text-white"
            >
              다시 시도
            </button>
          </div>
        )}

        {!loading && !error && graph && (
          <>
            {activeView === 'overview' && (
              <OverviewView
                graph={graph}
                onNavigate={navigate}
                onOpenQueryPreset={openQueryInGraph}
              />
            )}
            {activeView === 'graph' && (
              <GraphExplorerView
                graph={graph}
                activePreset={activePreset}
                onChangePreset={setActivePreset}
                focusNodeId={focusNodeId}
                onClearFocusNode={clearFocusNode}
              />
            )}
            {activeView === 'queries' && (
              <QueryAnalysisView graph={graph} onOpenQueryInGraph={openQueryInGraph} />
            )}
            {activeView === 'comparison' && (
              <ComparisonView graph={graph} onInspectShow={inspectNodeInGraph} />
            )}
            {activeView === 'data' && (
              <DataTableView graph={graph} onInspectNode={inspectNodeInGraph} />
            )}
          </>
        )}
      </main>

      <footer className="mt-16 border-t border-[var(--color-line)] bg-[var(--color-paper)]">
        <div className="mx-auto flex max-w-[1360px] flex-col items-start justify-between gap-3 px-5 py-6 text-xs text-[var(--color-ink-muted)] sm:flex-row sm:items-center sm:px-8">
          <div>
            중소극장 뮤지컬의 관객 신뢰와 시장 지속 가능성 · 정수연 (식물생명과학과) · 2026년 12월 23일
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => navigate('data')}
              className="cursor-pointer hover:text-[var(--color-ink)]"
            >
              데이터 정합성 메모
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              disabled={!graph}
              className="cursor-pointer hover:text-[var(--color-ink)] disabled:opacity-40"
            >
              원본 Neo4j JSON
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
