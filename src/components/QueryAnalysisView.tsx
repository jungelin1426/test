import { useState } from 'react';
import { ArrowRight, Check, Copy } from 'lucide-react';
import { RESEARCH_QUERIES } from '../data/researchContent';
import { formatKrw } from '../data/parseNeo4j';
import type { EnrichedShow, ParsedGraph, QueryPresetId } from '../types/ontology';

interface QueryAnalysisViewProps {
  graph: ParsedGraph;
  onOpenQueryInGraph: (preset: QueryPresetId) => void;
}

function QueryResultTable({ queryId, graph }: { queryId: Exclude<QueryPresetId, 'all'>; graph: ParsedGraph }) {
  const shows: EnrichedShow[] = graph.shows;

  if (queryId === 'q1') {
    const filtered = shows.filter((s) => s.venue && s.venue.seats >= 300 && s.venue.seats <= 500);
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-line-strong)] text-[var(--color-ink-muted)]">
              <th className="py-2.5 pr-4 font-medium">작품</th>
              <th className="py-2.5 pr-4 font-medium">제작사</th>
              <th className="py-2.5 pr-4 font-medium">공연장 (좌석수)</th>
              <th className="py-2.5 pr-4 font-medium">등급별 정가</th>
              <th className="py-2.5 pr-4 font-medium">가격·판촉 조합</th>
              <th className="py-2.5 text-right font-medium">점유율</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-line)]">
            {filtered.map((s) => (
              <tr key={s.gid} className="hover:bg-[var(--color-paper)]">
                <td className="py-3 pr-4 font-medium text-[var(--color-ink)]">
                  <div>{s.displayName}</div>
                  <div className="text-[11px] font-normal text-[var(--color-ink-muted)]">
                    {s.type} · {s.rerun ? '재공연' : '초연'}
                  </div>
                </td>
                <td className="py-3 pr-4 text-[var(--color-ink-secondary)]">
                  {s.company?.name ?? '—'}
                </td>
                <td className="py-3 pr-4 text-[var(--color-ink-secondary)] tabular-nums">
                  {s.venue?.node.name} ({s.venue?.seats}석)
                </td>
                <td className="py-3 pr-4 font-mono text-[11px] text-[var(--color-ink)] tabular-nums">
                  {s.priceTiers.map((t) => `${t.name} ${formatKrw(t.price)}`).join(' / ')}
                </td>
                <td className="py-3 pr-4 text-[var(--color-ink-secondary)]">
                  {s.deals.map((d) => (d.rate ? `${d.name}(${d.rate}%)` : d.name)).join(' · ')}
                </td>
                <td className="py-3 text-right font-mono font-medium text-[var(--color-ink)] tabular-nums">
                  {s.occupancy}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (queryId === 'q2') {
    const sorted = [...shows].sort((a, b) => Number(b.hasPriceIncrease) - Number(a.hasPriceIncrease) || b.occupancy - a.occupancy);
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-line-strong)] text-[var(--color-ink-muted)]">
              <th className="py-2.5 pr-4 font-medium">작품</th>
              <th className="py-2.5 pr-4 font-medium">운영 축 분류</th>
              <th className="py-2.5 pr-4 font-medium">재공연</th>
              <th className="py-2.5 pr-4 font-medium">연결된 정책 (할인율)</th>
              <th className="py-2.5 text-right font-medium">점유율</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-line)]">
            {sorted.map((s) => (
              <tr key={s.gid} className="hover:bg-[var(--color-paper)]">
                <td className="py-3 pr-4 font-medium text-[var(--color-ink)]">{s.displayName}</td>
                <td className="py-3 pr-4 font-medium">
                  <span className={s.hasPriceIncrease ? 'text-[var(--color-venue)]' : 'text-[var(--color-deal)]'}>
                    {s.hasPriceIncrease ? '정가상향 · MD 병행' : '할인 중심 보완'}
                  </span>
                </td>
                <td className="py-3 pr-4 text-[var(--color-ink-secondary)]">
                  {s.rerun ? '재공연 (Y)' : '초연 (N)'}
                </td>
                <td className="py-3 pr-4 text-[var(--color-ink-secondary)]">
                  {s.deals.map((d) => (d.rate ? `${d.name} ${d.rate}%` : d.name)).join(' · ')}
                </td>
                <td className="py-3 text-right font-mono font-medium text-[var(--color-ink)] tabular-nums">
                  {s.occupancy}%
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  if (queryId === 'q3') {
    const tiered = shows.filter((s) => s.pricing === '등급제');
    const single = shows.filter((s) => s.pricing === '단일가');
    const avg = (list: EnrichedShow[]) =>
      list.length ? list.reduce((a, b) => a + b.occupancy, 0) / list.length : 0;
    const rangeText = (list: EnrichedShow[]) =>
      list.length
        ? `${Math.min(...list.map((x) => x.occupancy))}% ~ ${Math.max(...list.map((x) => x.occupancy))}%`
        : '—';

    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[580px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-line-strong)] text-[var(--color-ink-muted)]">
              <th className="py-2.5 pr-4 font-medium">가격제 구분</th>
              <th className="py-2.5 pr-4 font-medium">공연장 규모</th>
              <th className="py-2.5 pr-4 font-medium">포함 작품</th>
              <th className="py-2.5 pr-4 text-right font-medium">점유율 범위</th>
              <th className="py-2.5 text-right font-medium">평균 점유율</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-line)]">
            <tr className="hover:bg-[var(--color-paper)]">
              <td className="py-3 pr-4 font-semibold text-[var(--color-tier)]">등급제 (2~3단계)</td>
              <td className="py-3 pr-4 text-[var(--color-ink-secondary)]">중극장 (380~420석)</td>
              <td className="py-3 pr-4 text-[var(--color-ink)]">
                {tiered.map((s) => `${s.displayName}(${s.occupancy}%)`).join(', ')}
              </td>
              <td className="py-3 pr-4 text-right font-mono text-[var(--color-ink-secondary)] tabular-nums">
                {rangeText(tiered)}
              </td>
              <td className="py-3 text-right font-mono font-semibold text-[var(--color-ink)] tabular-nums">
                {avg(tiered).toFixed(1)}%
              </td>
            </tr>
            <tr className="hover:bg-[var(--color-paper)]">
              <td className="py-3 pr-4 font-semibold text-[var(--color-venue)]">단일가 (전석)</td>
              <td className="py-3 pr-4 text-[var(--color-ink-secondary)]">소극장 (180~210석)</td>
              <td className="py-3 pr-4 text-[var(--color-ink)]">
                {single.map((s) => `${s.displayName}(${s.occupancy}%)`).join(', ')}
              </td>
              <td className="py-3 pr-4 text-right font-mono text-[var(--color-ink-secondary)] tabular-nums">
                {rangeText(single)}
              </td>
              <td className="py-3 text-right font-mono font-semibold text-[var(--color-ink)] tabular-nums">
                {avg(single).toFixed(1)}%
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  }

  if (queryId === 'q4') {
    const companies = graph.nodes.filter((n) => n.label === 'Company').sort((a, b) => a.gid.localeCompare(b.gid));
    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-[var(--color-line-strong)] text-[var(--color-ink-muted)]">
              <th className="py-2.5 pr-4 font-medium">제작사 (성향)</th>
              <th className="py-2.5 pr-4 font-medium">작품</th>
              <th className="py-2.5 pr-4 font-medium">극장 · 가격제</th>
              <th className="py-2.5 pr-4 font-medium">판촉 조합</th>
              <th className="py-2.5 text-right font-medium">점유율</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--color-line)]">
            {companies.flatMap((c) => {
              const cShows = shows.filter((s) => s.company?.id === c.id);
              return cShows.map((s, idx) => (
                <tr key={s.gid} className="hover:bg-[var(--color-paper)]">
                  <td className="py-3 pr-4 text-[var(--color-ink)]">
                    {idx === 0 ? (
                      <div>
                        <div className="font-semibold text-[var(--color-company)]">{c.name}</div>
                        <div className="text-[11px] text-[var(--color-ink-muted)]">
                          {String(c.properties.style ?? '')}
                        </div>
                      </div>
                    ) : (
                      <span className="text-[var(--color-ink-muted)]">〃</span>
                    )}
                  </td>
                  <td className="py-3 pr-4 font-medium text-[var(--color-ink)]">{s.displayName}</td>
                  <td className="py-3 pr-4 text-[var(--color-ink-secondary)]">
                    {s.venue?.size} · {s.pricing} ({s.priceTiers.length}단계)
                  </td>
                  <td className="py-3 pr-4 text-[var(--color-ink-secondary)]">
                    {s.deals.map((d) => (d.rate ? `${d.name}(${d.rate}%)` : d.name)).join(' · ')}
                  </td>
                  <td className="py-3 text-right font-mono font-medium text-[var(--color-ink)] tabular-nums">
                    {s.occupancy}%
                  </td>
                </tr>
              ));
            })}
          </tbody>
        </table>
      </div>
    );
  }

  // q5 missing data verification
  const premieres = shows.filter((s) => !s.rerun);
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] border-collapse text-left text-xs">
        <thead>
          <tr className="border-b border-[var(--color-line-strong)] text-[var(--color-ink-muted)]">
            <th className="py-2.5 pr-4 font-medium">비교 대상 초연작</th>
            <th className="py-2.5 pr-4 font-medium">데이터 상태</th>
            <th className="py-2.5 pr-4 font-medium">구분 · 가격제</th>
            <th className="py-2.5 pr-4 font-medium">정가상향·MD</th>
            <th className="py-2.5 text-right font-medium">잔여석할인</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[var(--color-line)]">
          <tr className="bg-[var(--color-show-soft)]/50">
            <td className="py-3 pr-4 font-semibold text-[var(--color-show)]">회색도시_2025</td>
            <td className="py-3 pr-4 font-medium text-[var(--color-show)]">스냅샷 누락 (추가 필요)</td>
            <td className="py-3 pr-4 text-[var(--color-ink-muted)]">라이선스 초연 (예정)</td>
            <td className="py-3 pr-4 text-[var(--color-ink-muted)]">미확인</td>
            <td className="py-3 text-right font-mono text-[var(--color-ink-muted)]">—</td>
          </tr>
          {premieres.map((s) => {
            const residual = s.deals.find((d) => d.name === '잔여석할인');
            return (
              <tr key={s.gid} className="hover:bg-[var(--color-paper)]">
                <td className="py-3 pr-4 font-medium text-[var(--color-ink)]">{s.name}</td>
                <td className="py-3 pr-4 text-[var(--color-company)]">수록 완료 ({s.gid})</td>
                <td className="py-3 pr-4 text-[var(--color-ink-secondary)]">
                  {s.type} 초연 · {s.pricing}
                </td>
                <td className="py-3 pr-4 text-[var(--color-ink-secondary)]">
                  {s.hasPriceIncrease || s.hasMdPackage ? '있음' : '없음'}
                </td>
                <td className="py-3 text-right font-mono font-medium text-[var(--color-ink)] tabular-nums">
                  {residual ? `${residual.rate}%` : '없음'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function QueryAnalysisView({ graph, onOpenQueryInGraph }: QueryAnalysisViewProps) {
  const [selectedId, setSelectedId] = useState<Exclude<QueryPresetId, 'all'>>('q1');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeQuery = RESEARCH_QUERIES.find((q) => q.id === selectedId) ?? RESEARCH_QUERIES[0];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard error in restricted preview context
    }
  };

  return (
    <div className="mx-auto max-w-[1360px] px-5 py-8 sm:px-8 sm:py-10">
      <div className="border-b border-[var(--color-line)] pb-5">
        <div className="text-xs font-medium text-[var(--color-ink-muted)]">보고서 연동 분석</div>
        <h1 className="mt-1 font-serif text-2xl font-semibold text-[var(--color-ink)] sm:text-[28px]">
          Neo4j 질의 분석 (1–5)
        </h1>
        <p className="mt-2 max-w-[68ch] text-sm leading-relaxed text-[var(--color-ink-secondary)]">
          기획안에 작성된 4건의 핵심 질의와 1건의 누락 검증 질의(회색도시_2025)를 실제 JSON 데이터에
          대입해 실행 결과표와 해석 포인트를 함께 제공합니다.
        </p>
      </div>

      {/* Selector Rail + Detail */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <div className="lg:col-span-3">
          <div className="flex flex-row gap-1 overflow-x-auto pb-2 lg:flex-col lg:overflow-visible lg:pb-0">
            {RESEARCH_QUERIES.map((q) => {
              const active = q.id === selectedId;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedId(q.id)}
                  className={`cursor-pointer rounded-md border px-3.5 py-3 text-left transition-colors shrink-0 lg:w-full ${
                    active
                      ? 'border-[var(--color-ink)] bg-[var(--color-surface)]'
                      : 'border-transparent hover:bg-[var(--color-surface-muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-xs font-medium ${
                        q.isMissingDataCase ? 'text-[var(--color-show)]' : 'text-[var(--color-ink-muted)]'
                      }`}
                    >
                      {q.index}
                    </span>
                    {q.isMissingDataCase && (
                      <span className="text-[10.5px] font-medium text-[var(--color-show)]">누락</span>
                    )}
                  </div>
                  <div
                    className={`mt-1 text-sm font-medium whitespace-nowrap lg:whitespace-normal ${
                      active ? 'text-[var(--color-ink)]' : 'text-[var(--color-ink-secondary)]'
                    }`}
                  >
                    {q.shortTitle}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-9">
          <article className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-line)] pb-5 sm:flex-row sm:items-start">
              <div className="max-w-[65ch]">
                <div className="flex items-center gap-2 text-xs text-[var(--color-ink-muted)]">
                  <span className="font-mono font-medium text-[var(--color-show)]">
                    {activeQuery.index}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeQuery.shortTitle}</span>
                  {activeQuery.isMissingDataCase && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-[var(--color-show)]">데이터 결손 검증</span>
                    </>
                  )}
                </div>
                <h2 className="mt-2 font-serif text-xl font-semibold leading-snug text-[var(--color-ink)]">
                  {activeQuery.title}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => onOpenQueryInGraph(activeQuery.id)}
                className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-paper)] px-3.5 py-2 text-xs font-medium text-[var(--color-ink)] whitespace-nowrap shrink-0 transition-colors hover:border-[var(--color-ink)]"
              >
                <span>서브그래프 보기</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Cypher Code */}
            <div className="mt-6">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-[var(--color-ink-muted)]">Cypher 질의문</h3>
                <button
                  type="button"
                  onClick={() => handleCopy(activeQuery.id, activeQuery.cypher)}
                  className="inline-flex cursor-pointer items-center gap-1 text-xs text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]"
                >
                  {copiedId === activeQuery.id ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedId === activeQuery.id ? '복사됨' : '복사'}</span>
                </button>
              </div>
              <pre className="mt-2 overflow-x-auto rounded-md border border-[var(--color-line)] bg-[var(--color-paper)] p-4 font-mono text-xs leading-relaxed text-[var(--color-ink)]">
                {activeQuery.cypher}
              </pre>
            </div>

            {/* Live Computed Table */}
            <div className="mt-7">
              <h3 className="mb-3 text-xs font-semibold text-[var(--color-ink-muted)]">
                실시간 조회 결과 (JSON 스냅샷 기반)
              </h3>
              <QueryResultTable queryId={activeQuery.id} graph={graph} />
            </div>

            {/* Findings & Interpretations */}
            <div className="mt-8 grid grid-cols-1 gap-8 border-t border-[var(--color-line)] pt-7 md:grid-cols-2">
              <div>
                <h3 className="font-serif text-base font-semibold text-[var(--color-ink)]">
                  알 수 있는 것
                </h3>
                <ul className="mt-3 space-y-2.5 text-[13.5px] leading-[1.7] text-[var(--color-ink-secondary)]">
                  {activeQuery.findings.map((line, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className="mt-0.5 font-mono text-[11px] text-[var(--color-ink-muted)] tabular-nums">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h3 className="font-serif text-base font-semibold text-[var(--color-ink)]">
                  해석 포인트
                </h3>
                <ul className="mt-3 space-y-2.5 text-[13.5px] leading-[1.7] text-[var(--color-ink-secondary)]">
                  {activeQuery.interpretations.map((line, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className="mt-0.5 font-mono text-[11px] text-[var(--color-show)] tabular-nums">
                        {String(i + 1).padStart(2, '0')}
                      </span>
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
