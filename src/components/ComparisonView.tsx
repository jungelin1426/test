import { useMemo, useState } from 'react';
import { formatKrw } from '../data/parseNeo4j';
import type { EnrichedShow, ParsedGraph } from '../types/ontology';

interface ComparisonViewProps {
  graph: ParsedGraph;
  onInspectShow: (nodeId: string) => void;
}

type ShowFilter = 'all' | '등급제' | '단일가' | '재공연' | '초연';

function OccupancyPriceScatter({
  shows,
  hoveredId,
  onHover,
  onSelect,
}: {
  shows: EnrichedShow[];
  hoveredId: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const width = 560;
  const height = 310;
  const pad = { top: 24, right: 28, bottom: 48, left: 56 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const xMin = 48000;
  const xMax = 94000;
  const yMin = 55;
  const yMax = 98;

  const toX = (price: number) => pad.left + ((price - xMin) / (xMax - xMin)) * plotW;
  const toY = (occ: number) => pad.top + ((yMax - occ) / (yMax - yMin)) * plotH;

  const xTicks = [50000, 60000, 70000, 80000, 90000];
  const yTicks = [60, 70, 80, 90];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="block w-full"
      role="img"
      aria-label="최고 정가 대비 객석점유율 분포 차트"
    >
      {/* Gridlines */}
      {yTicks.map((y) => (
        <g key={y}>
          <line
            x1={pad.left}
            y1={toY(y)}
            x2={width - pad.right}
            y2={toY(y)}
            stroke="#ECE9E2"
            strokeDasharray={y === 80 ? '3 3' : undefined}
          />
          <text
            x={pad.left - 10}
            y={toY(y)}
            textAnchor="end"
            dominantBaseline="central"
            className="fill-[#75726B] font-mono text-[10.5px]"
          >
            {y}%
          </text>
        </g>
      ))}
      {xTicks.map((x) => (
        <g key={x}>
          <line x1={toX(x)} y1={pad.top} x2={toX(x)} y2={height - pad.bottom} stroke="#F3F1EC" />
          <text
            x={toX(x)}
            y={height - pad.bottom + 18}
            textAnchor="middle"
            className="fill-[#75726B] font-mono text-[10.5px]"
          >
            {(x / 10000).toFixed(0)}만
          </text>
        </g>
      ))}

      {/* Axes */}
      <line x1={pad.left} y1={pad.top} x2={pad.left} y2={height - pad.bottom} stroke="#CFCAC0" />
      <line
        x1={pad.left}
        y1={height - pad.bottom}
        x2={width - pad.right}
        y2={height - pad.bottom}
        stroke="#CFCAC0"
      />
      <text
        x={pad.left + plotW / 2}
        y={height - 10}
        textAnchor="middle"
        className="fill-[#52504B] text-[11px]"
      >
        최고 정가 (원)
      </text>
      <text
        x={14}
        y={pad.top + plotH / 2}
        textAnchor="middle"
        transform={`rotate(-90, 14, ${pad.top + plotH / 2})`}
        className="fill-[#52504B] text-[11px]"
      >
        객석점유율 (%)
      </text>

      {/* Points (bubble size ~ venue seats) */}
      {shows.map((s) => {
        const cx = toX(s.maxPrice);
        const cy = toY(s.occupancy);
        const r = s.venue ? 8 + (s.venue.seats / 420) * 10 : 12;
        const isTiered = s.pricing === '등급제';
        const color = isTiered ? '#9E2A2B' : '#2B4C7E';
        const isHovered = hoveredId === s.node.id;
        const labelOffsetY = s.gid === 'S003' ? -r - 8 : s.gid === 'S004' ? r + 13 : -r - 7;
        const labelAnchor = s.gid === 'S003' ? 'end' : 'middle';
        const labelX = s.gid === 'S003' ? cx + 10 : cx;

        return (
          <g
            key={s.gid}
            className="cursor-pointer"
            onMouseEnter={() => onHover(s.node.id)}
            onMouseLeave={() => onHover(null)}
            onClick={() => onSelect(s.node.id)}
          >
            <circle
              cx={cx}
              cy={cy}
              r={isHovered ? r + 3 : r}
              fill={color}
              fillOpacity={s.rerun ? 0.22 : 0.08}
              stroke={color}
              strokeWidth={isHovered ? 2.2 : 1.5}
              strokeDasharray={s.rerun ? undefined : '3 2'}
            />
            <circle cx={cx} cy={cy} r={2.8} fill={color} />
            <text
              x={labelX}
              y={cy + labelOffsetY}
              textAnchor={labelAnchor}
              className="text-[11px] font-medium"
              fill="#181715"
            >
              {s.displayName} ({s.occupancy}%)
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function ComparisonView({ graph, onInspectShow }: ComparisonViewProps) {
  const [filter, setFilter] = useState<ShowFilter>('all');
  const [hoveredShowId, setHoveredShowId] = useState<string | null>(null);

  const filteredShows = useMemo(() => {
    return graph.shows.filter((s) => {
      if (filter === 'all') return true;
      if (filter === '등급제' || filter === '단일가') return s.pricing === filter;
      if (filter === '재공연') return s.rerun;
      if (filter === '초연') return !s.rerun;
      return true;
    });
  }, [graph.shows, filter]);

  const dealNodes = useMemo(
    () => graph.nodes.filter((n) => n.label === 'Deal').sort((a, b) => a.gid.localeCompare(b.gid)),
    [graph.nodes],
  );

  const companySummaries = useMemo(() => {
    return graph.nodes
      .filter((n) => n.label === 'Company')
      .sort((a, b) => a.gid.localeCompare(b.gid))
      .map((c) => {
        const cShows = graph.shows.filter((s) => s.company?.id === c.id);
        const avgOcc = cShows.length
          ? cShows.reduce((acc, s) => acc + s.occupancy, 0) / cShows.length
          : 0;
        const avgPrice = cShows.length
          ? cShows.reduce((acc, s) => acc + s.maxPrice, 0) / cShows.length
          : 0;
        const hasUp = cShows.some((s) => s.hasPriceIncrease);
        const hasResidual = cShows.some((s) => s.hasResidualDiscount);
        return { company: c, shows: cShows, avgOcc, avgPrice, hasUp, hasResidual };
      });
  }, [graph]);

  const maxTierPrice = 90000;
  const tierColor: Record<string, string> = {
    R석: '#9E2A2B',
    S석: '#9C6B1E',
    A석: '#75726B',
    전석: '#2B4C7E',
  };

  const filterTabs: Array<{ id: ShowFilter; label: string }> = [
    { id: 'all', label: '전체 (5)' },
    { id: '등급제', label: '등급제 (3)' },
    { id: '단일가', label: '단일가 (2)' },
    { id: '재공연', label: '재공연 (3)' },
    { id: '초연', label: '초연 (2)' },
  ];

  return (
    <div className="mx-auto max-w-[1360px] px-5 py-8 sm:px-8 sm:py-10">
      <div className="flex flex-col justify-between gap-4 border-b border-[var(--color-line)] pb-5 sm:flex-row sm:items-end">
        <div>
          <div className="text-xs font-medium text-[var(--color-ink-muted)]">정량 비교</div>
          <h1 className="mt-1 font-serif text-2xl font-semibold text-[var(--color-ink)] sm:text-[28px]">
            가격·점유율·판촉 전략 비교
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--color-surface-muted)] p-1">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                filter === tab.id
                  ? 'bg-[var(--color-surface)] text-[var(--color-ink)] shadow-sm'
                  : 'text-[var(--color-ink-secondary)] hover:text-[var(--color-ink)]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Top Row: Scatter + Tier Bar Breakdown */}
      <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <section className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-6 lg:col-span-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[var(--color-ink)]">
                최고 정가 대비 객석점유율
              </h2>
              <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
                원 크기는 실질 좌석수, 실선은 재공연(Y), 점선은 초연(N)입니다.
              </p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-[var(--color-ink-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--color-show)]" />
                등급제
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full bg-[var(--color-venue)]" />
                단일가
              </span>
            </div>
          </div>

          <div className="mt-4">
            <OccupancyPriceScatter
              shows={filteredShows}
              hoveredId={hoveredShowId}
              onHover={setHoveredShowId}
              onSelect={onInspectShow}
            />
          </div>
        </section>

        <section className="rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-6 lg:col-span-6">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[var(--color-ink)]">
              객석 등급별 실제 정가 구성
            </h2>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              관계 속성(HAS_PRICE_TIER.price)에 기록된 등급별 정가 비교입니다.
            </p>
          </div>

          <div className="mt-5 space-y-4">
            {filteredShows.map((s) => (
              <div
                key={s.gid}
                onClick={() => onInspectShow(s.node.id)}
                className="cursor-pointer rounded-md border border-[var(--color-line)] p-3.5 transition-colors hover:border-[var(--color-line-strong)]"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-sm font-semibold text-[var(--color-ink)]">
                    {s.displayName}
                    <span className="ml-2 text-xs font-normal text-[var(--color-ink-muted)]">
                      {s.venue?.node.name} ({s.venue?.seats}석)
                    </span>
                  </div>
                  <div className="font-mono text-xs font-medium text-[var(--color-ink)] tabular-nums">
                    점유율 {s.occupancy}%
                  </div>
                </div>

                <div className="mt-3 space-y-1.5">
                  {s.priceTiers.map((tier) => {
                    const widthPct = Math.max(12, Math.round((tier.price / maxTierPrice) * 100));
                    return (
                      <div key={tier.gid} className="grid grid-cols-12 items-center gap-2 text-[11px]">
                        <span className="col-span-2 font-medium text-[var(--color-ink-secondary)]">
                          {tier.name}
                        </span>
                        <div className="col-span-7 h-2.5 overflow-hidden rounded-[2px] bg-[var(--color-surface-muted)]">
                          <div
                            className="h-full rounded-[2px]"
                            style={{
                              width: `${widthPct}%`,
                              backgroundColor: tierColor[tier.name] ?? '#52504B',
                            }}
                          />
                        </div>
                        <span className="col-span-3 text-right font-mono text-[var(--color-ink)] tabular-nums">
                          {formatKrw(tier.price)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Show × Deal Matrix */}
      <section className="mt-10 rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-6">
        <div className="flex flex-col justify-between gap-2 border-b border-[var(--color-line)] pb-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[var(--color-ink)]">
              작품별 가격·할인·MD 정책 매트릭스
            </h2>
            <p className="mt-1 text-xs text-[var(--color-ink-muted)]">
              OFFERS_DEAL 관계와 할인율 속성(rate)을 교차 표로 정리했습니다.
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--color-line-strong)] text-[var(--color-ink-muted)]">
                <th className="py-3 pr-4 font-medium">작품</th>
                <th className="py-3 pr-4 font-medium">구분 · 재공연</th>
                {dealNodes.map((d) => (
                  <th key={d.gid} className="px-2 py-3 text-center font-medium">
                    <div>{d.name}</div>
                    <div className="mt-0.5 text-[10px] font-normal text-[var(--color-ink-muted)]">
                      {String(d.properties.type ?? '')}
                    </div>
                  </th>
                ))}
                <th className="py-3 pl-4 text-right font-medium">점유율</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line)]">
              {filteredShows.map((s) => (
                <tr key={s.gid} className="hover:bg-[var(--color-paper)]">
                  <td className="py-3.5 pr-4">
                    <button
                      type="button"
                      onClick={() => onInspectShow(s.node.id)}
                      className="cursor-pointer font-semibold text-[var(--color-ink)] hover:text-[var(--color-show)]"
                    >
                      {s.displayName}
                    </button>
                    <div className="text-[11px] text-[var(--color-ink-muted)]">{s.company?.name}</div>
                  </td>
                  <td className="py-3.5 pr-4 text-[var(--color-ink-secondary)]">
                    {s.type} · {s.rerun ? '재공연' : '초연'}
                  </td>
                  {dealNodes.map((d) => {
                    const match = s.deals.find((item) => item.gid === d.gid);
                    const isPositive = d.name === '정가상향' || d.properties.type === 'MD';
                    const isResidual = d.name === '잔여석할인';
                    return (
                      <td key={d.gid} className="px-2 py-3.5 text-center font-mono tabular-nums">
                        {match ? (
                          <span
                            className={`inline-block font-semibold ${
                              isResidual
                                ? 'text-[var(--color-show)]'
                                : isPositive
                                  ? 'text-[var(--color-venue)]'
                                  : 'text-[var(--color-ink)]'
                            }`}
                          >
                            {match.rate !== undefined ? `${match.rate}%` : '적용'}
                          </span>
                        ) : (
                          <span className="text-[#C8C3B9]">—</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-3.5 pl-4 text-right font-mono font-semibold text-[var(--color-ink)] tabular-nums">
                    {s.occupancy}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Company Portfolio */}
      <section className="mt-10">
        <h2 className="font-serif text-lg font-semibold text-[var(--color-ink)]">
          제작사별 포트폴리오 요약
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
          {companySummaries.map(({ company, shows: cShows, avgOcc, avgPrice, hasUp, hasResidual }) => (
            <div
              key={company.gid}
              className="flex flex-col justify-between rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-5"
            >
              <div>
                <div className="text-xs text-[var(--color-ink-muted)]">
                  {String(company.properties.style ?? '')} · {company.gid}
                </div>
                <h3 className="mt-1 font-serif text-lg font-semibold text-[var(--color-company)]">
                  {company.name}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-[var(--color-ink-secondary)]">
                  {String(company.properties.desc ?? '')}
                </p>

                <dl className="mt-4 divide-y divide-[var(--color-line)] border-y border-[var(--color-line)] text-xs">
                  <div className="flex justify-between py-2">
                    <dt className="text-[var(--color-ink-muted)]">제작 작품 수</dt>
                    <dd className="font-mono font-medium text-[var(--color-ink)] tabular-nums">
                      {cShows.length}편
                    </dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-[var(--color-ink-muted)]">평균 점유율</dt>
                    <dd className="font-mono font-medium text-[var(--color-ink)] tabular-nums">
                      {avgOcc.toFixed(1)}%
                    </dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-[var(--color-ink-muted)]">평균 최고 정가</dt>
                    <dd className="font-mono font-medium text-[var(--color-ink)] tabular-nums">
                      {formatKrw(Math.round(avgPrice))}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2">
                    <dt className="text-[var(--color-ink-muted)]">판촉 특징</dt>
                    <dd className="font-medium text-[var(--color-ink)]">
                      {hasUp && hasResidual
                        ? '인상·할인 이원화'
                        : hasUp
                          ? '정가상향·MD 중심'
                          : '할인 중심'}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {cShows.map((s) => (
                  <button
                    key={s.gid}
                    type="button"
                    onClick={() => onInspectShow(s.node.id)}
                    className="cursor-pointer border-b border-[var(--color-line-strong)] pb-0.5 text-xs font-medium text-[var(--color-ink)] hover:border-[var(--color-ink)]"
                  >
                    {s.displayName} ({s.occupancy}%)
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
