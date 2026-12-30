import { ArrowRight } from 'lucide-react';
import { CORE_QUESTIONS, NODE_STYLE_META } from '../data/researchContent';
import { formatKrw } from '../data/parseNeo4j';
import type { AppView, NodeLabel, ParsedGraph, QueryPresetId } from '../types/ontology';

interface OverviewViewProps {
  graph: ParsedGraph;
  onNavigate: (view: AppView) => void;
  onOpenQueryPreset: (preset: QueryPresetId) => void;
}

const PREVIEW_ORDER: Record<NodeLabel, number> = {
  Company: 0,
  Show: 1,
  Venue: 2,
  PriceTier: 2,
  Deal: 3,
};

function MiniNetworkPreview({
  graph,
  onOpenGraph,
}: {
  graph: ParsedGraph;
  onOpenGraph: () => void;
}) {
  const width = 580;
  const height = 400;

  const companies = graph.nodes.filter((n) => n.label === 'Company').sort((a, b) => a.gid.localeCompare(b.gid));
  const shows = graph.nodes.filter((n) => n.label === 'Show').sort((a, b) => a.gid.localeCompare(b.gid));
  const midRight = [
    ...graph.nodes.filter((n) => n.label === 'Venue').sort((a, b) => a.gid.localeCompare(b.gid)),
    ...graph.nodes.filter((n) => n.label === 'PriceTier').sort((a, b) => a.gid.localeCompare(b.gid)),
  ];
  const deals = graph.nodes.filter((n) => n.label === 'Deal').sort((a, b) => a.gid.localeCompare(b.gid));

  const positions = new Map<string, { x: number; y: number }>();

  const distribute = (items: typeof shows, x: number, padTop: number, padBottom: number) => {
    const usable = height - padTop - padBottom;
    items.forEach((item, idx) => {
      const y = items.length === 1 ? height / 2 : padTop + (usable * idx) / (items.length - 1);
      positions.set(item.id, { x, y });
    });
  };

  distribute(companies, 68, 72, 72);
  distribute(shows, 212, 48, 48);
  distribute(midRight, 368, 36, 36);
  distribute(deals, 510, 48, 48);

  return (
    <div className="flex h-full flex-col justify-between rounded-lg border border-[var(--color-line)] bg-[var(--color-surface)] p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4 border-b border-[var(--color-line)] pb-3">
        <div className="text-xs font-medium text-[var(--color-ink-secondary)]">
          전체 온톨로지 구조 미리보기
        </div>
        <button
          type="button"
          onClick={onOpenGraph}
          className="inline-flex cursor-pointer items-center gap-1 text-xs font-medium text-[var(--color-show)] whitespace-nowrap shrink-0 transition-opacity hover:opacity-75"
        >
          <span>확대 탐색</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="relative my-3 flex-1 overflow-hidden">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-full w-full min-h-[280px]"
          role="img"
          aria-label="제작사, 작품, 공연장, 객석등급, 가격정책으로 연결된 중소극장 뮤지컬 지식그래프 미리보기"
        >
          {/* Column subtle labels */}
          <text x="68" y="18" textAnchor="middle" className="fill-[#75726B] text-[10px] font-medium">
            제작사
          </text>
          <text x="212" y="18" textAnchor="middle" className="fill-[#75726B] text-[10px] font-medium">
            작품
          </text>
          <text x="368" y="18" textAnchor="middle" className="fill-[#75726B] text-[10px] font-medium">
            공연장 · 등급
          </text>
          <text x="510" y="18" textAnchor="middle" className="fill-[#75726B] text-[10px] font-medium">
            가격정책
          </text>

          {/* Relationships */}
          {graph.relationships.map((rel) => {
            const s = positions.get(rel.startId);
            const t = positions.get(rel.endId);
            if (!s || !t) return null;
            const sLabel = graph.nodeById[rel.startId]?.label ?? 'Show';
            const tLabel = graph.nodeById[rel.endId]?.label ?? 'Show';
            const forward = PREVIEW_ORDER[sLabel] <= PREVIEW_ORDER[tLabel];
            const x1 = forward ? s.x : t.x;
            const y1 = forward ? s.y : t.y;
            const x2 = forward ? t.x : s.x;
            const y2 = forward ? t.y : s.y;
            const dx = (x2 - x1) * 0.45;
            const strokeColor =
              rel.type === 'PRODUCED'
                ? '#2D6A4F'
                : rel.type === 'STAGED_AT'
                  ? '#2B4C7E'
                  : rel.type === 'HAS_PRICE_TIER'
                    ? '#9C6B1E'
                    : '#6B4C6E';
            return (
              <path
                key={rel.id}
                d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`}
                fill="none"
                stroke={strokeColor}
                strokeOpacity={0.28}
                strokeWidth={1.3}
              />
            );
          })}

          {/* Nodes */}
          {graph.nodes.map((node) => {
            const pos = positions.get(node.id);
            if (!pos) return null;
            const meta = NODE_STYLE_META[node.label];
            const isShow = node.label === 'Show';
            const displayLabel = node.name.replace(/_2025$/, '').replace(/^예시/, '');
            return (
              <g
                key={node.id}
                transform={`translate(${pos.x}, ${pos.y})`}
                className="cursor-pointer"
                onClick={onOpenGraph}
              >
                <rect
                  x={isShow ? -44 : -40}
                  y={isShow ? -13 : -11}
                  width={isShow ? 88 : 80}
                  height={isShow ? 26 : 22}
                  rx={4}
                  fill={meta.softBg}
                  stroke={meta.border}
                  strokeWidth={1.1}
                />
                <text
                  textAnchor="middle"
                  dominantBaseline="central"
                  className="text-[10.5px] font-medium"
                  fill={meta.color}
                >
                  {displayLabel.length > 8 ? `${displayLabel.slice(0, 7)}…` : displayLabel}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-[var(--color-line)] pt-3 text-[11px] text-[var(--color-ink-muted)]">
        {(['Company', 'Show', 'Venue', 'PriceTier', 'Deal'] as NodeLabel[]).map((label) => (
          <span key={label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
            <span
              className="inline-block h-2 w-2 rounded-[2px]"
              style={{ backgroundColor: NODE_STYLE_META[label].color }}
            />
            <span>{NODE_STYLE_META[label].labelKo}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function OverviewView({ graph, onNavigate, onOpenQueryPreset }: OverviewViewProps) {
  const showCount = graph.shows.length;
  const avgOccupancy =
    showCount > 0
      ? graph.shows.reduce((sum, s) => sum + s.occupancy, 0) / showCount
      : 0;
  const minOccupancy = showCount > 0 ? Math.min(...graph.shows.map((s) => s.occupancy)) : 0;
  const maxOccupancy = showCount > 0 ? Math.max(...graph.shows.map((s) => s.occupancy)) : 0;
  const minPrice = showCount > 0 ? Math.min(...graph.shows.map((s) => s.maxPrice)) : 0;
  const maxPrice = showCount > 0 ? Math.max(...graph.shows.map((s) => s.maxPrice)) : 0;

  const classCounts = graph.nodes.reduce<Record<string, number>>((acc, n) => {
    acc[n.label] = (acc[n.label] ?? 0) + 1;
    return acc;
  }, {});

  const metrics = [
    {
      label: '전체 노드',
      value: `${graph.nodes.length}개`,
      note: `${Object.keys(classCounts).length}개 클래스 · 작품 ${classCounts.Show ?? 0}편 포함`,
    },
    {
      label: '전체 관계',
      value: `${graph.relationships.length}개`,
      note: 'PRODUCED · STAGED_AT · HAS_PRICE_TIER · OFFERS_DEAL',
    },
    {
      label: '평균 객석점유율',
      value: `${avgOccupancy.toFixed(1)}%`,
      note: `최저 ${minOccupancy}% – 최고 ${maxOccupancy}%`,
    },
    {
      label: '최고 정가 범위',
      value: `${(minPrice / 10000).toFixed(1)}–${(maxPrice / 10000).toFixed(1)}만원`,
      note: `${formatKrw(minPrice)} ~ ${formatKrw(maxPrice)}`,
    },
  ];

  return (
    <div className="mx-auto max-w-[1360px] px-5 py-10 sm:px-8 sm:py-14">
      {/* Split Hero */}
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="flex flex-col justify-center lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--color-ink-muted)]">
            <span>정수연 (식물생명과학과)</span>
            <span aria-hidden="true">·</span>
            <span>2026년 12월 23일</span>
            <span aria-hidden="true">·</span>
            <span>2025 대학로 예시 데이터</span>
          </div>

          <h1 className="mt-5 font-serif text-[clamp(2rem,3.6vw,3.15rem)] leading-[1.22] font-semibold tracking-tight text-[var(--color-ink)] text-balance">
            중소극장 뮤지컬의 관객 신뢰와 시장 지속 가능성
          </h1>

          <p className="mt-5 max-w-[54ch] text-[15px] leading-[1.78] text-[var(--color-ink-secondary)]">
            100~500석 규모의 대학로 중소극장 공연을 중심으로 제작사·공연장·객석 등급·할인 및
            MD 전략의 연결 구조를 Neo4j 지식그래프로 정리했습니다. 등급제와 단일가의 점유율 차이,
            정가상향과 잔여석 할인의 공존 패턴, 그리고 누락 데이터 검증 과정까지 한곳에서 탐색할 수
            있습니다.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-4">
            <button
              type="button"
              onClick={() => onNavigate('graph')}
              className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-[var(--color-show)] px-5 py-2.5 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#842223]"
            >
              <span>지식그래프 열기</span>
              <ArrowRight className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('queries')}
              className="cursor-pointer border-b border-[var(--color-line-strong)] py-2 text-sm font-medium text-[var(--color-ink)] whitespace-nowrap shrink-0 transition-colors hover:border-[var(--color-ink)]"
            >
              질의 5건 분석 보기
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <MiniNetworkPreview graph={graph} onOpenGraph={() => onNavigate('graph')} />
        </div>
      </section>

      {/* Full-width 4-column metric strip */}
      <section className="mt-12 grid grid-cols-2 gap-y-6 border-y border-[var(--color-line)] py-7 lg:grid-cols-4 lg:gap-x-8">
        {metrics.map((m, idx) => (
          <div
            key={m.label}
            className={`${idx > 0 ? 'lg:border-l lg:border-[var(--color-line)] lg:pl-8' : ''}`}
          >
            <div className="text-xs font-medium text-[var(--color-ink-muted)]">{m.label}</div>
            <div className="mt-1.5 font-serif text-2xl font-semibold tracking-tight text-[var(--color-ink)] tabular-nums sm:text-[26px]">
              {m.value}
            </div>
            <div className="mt-1 text-xs leading-relaxed text-[var(--color-ink-muted)]">{m.note}</div>
          </div>
        ))}
      </section>

      {/* Core Research Questions */}
      <section className="mt-16">
        <div className="flex flex-col justify-between gap-3 border-b border-[var(--color-line)] pb-5 sm:flex-row sm:items-end">
          <div>
            <div className="text-xs font-medium text-[var(--color-ink-muted)]">연구 설계</div>
            <h2 className="mt-1.5 font-serif text-2xl font-semibold text-[var(--color-ink)]">
              핵심 질문과 그래프 탐색 경로
            </h2>
          </div>
          <p className="text-xs text-[var(--color-ink-muted)]">
            각 질문을 클릭하면 해당 서브그래프가 지식그래프 화면에서 강조됩니다.
          </p>
        </div>

        <div className="divide-y divide-[var(--color-line)]">
          {CORE_QUESTIONS.map((q) => (
            <div
              key={q.number}
              className="grid grid-cols-1 gap-4 py-7 lg:grid-cols-12 lg:items-start lg:gap-8"
            >
              <div className="font-mono text-sm font-medium text-[var(--color-show)] tabular-nums lg:col-span-1">
                {q.number}.
              </div>
              <div className="lg:col-span-6">
                <h3 className="text-base font-semibold leading-relaxed text-[var(--color-ink)]">
                  {q.question}
                </h3>
                <div className="mt-2 font-mono text-xs leading-relaxed text-[var(--color-ink-muted)] break-all">
                  {q.path}
                </div>
              </div>
              <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center lg:col-span-5 lg:justify-end">
                <span className="text-xs text-[var(--color-ink-secondary)]">{q.outputForm}</span>
                <button
                  type="button"
                  onClick={() => onOpenQueryPreset(q.preset)}
                  className="inline-flex w-fit cursor-pointer items-center gap-1.5 rounded-md border border-[var(--color-line-strong)] bg-[var(--color-surface)] px-3.5 py-2 text-xs font-medium text-[var(--color-ink)] whitespace-nowrap shrink-0 transition-colors hover:border-[var(--color-ink)]"
                >
                  <span>그래프에서 확인</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Ontology Model & Data Scope */}
      <section className="mt-16 grid grid-cols-1 gap-10 border-t border-[var(--color-line)] pt-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <div className="text-xs font-medium text-[var(--color-ink-muted)]">데이터 범위 및 유의사항</div>
          <h2 className="mt-1.5 font-serif text-xl font-semibold text-[var(--color-ink)]">
            예시 스냅샷과 결손 검증 안내
          </h2>
          <p className="mt-4 text-sm leading-[1.8] text-[var(--color-ink-secondary)]">
            현재 웹사이트에 연결된 JSON 파일은 2025년 대학로 중소극장(180~420석)의 구조를 검증하기
            위해 작성된 예시 데이터(5개 작품 · 3개 제작사 · 4개 공연장)입니다. 기획안의 질의 5에
            등장하는 라이선스 초연작 「회색도시_2025」는 현재 스냅샷에 수록되어 있지 않아, 질의 분석 및
            그래프 화면에서 누락 상태로 명확히 표시했습니다.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-[var(--color-ink-muted)]">
            <span>참고 자료: 기획사 공식 사이트</span>
            <span aria-hidden="true">·</span>
            <span>위키백과/나무위키</span>
            <span aria-hidden="true">·</span>
            <span>실제 소비자 SNS</span>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="text-xs font-medium text-[var(--color-ink-muted)]">온톨로지 클래스 구성</div>
          <div className="mt-3 divide-y divide-[var(--color-line)] border-y border-[var(--color-line)]">
            {(['Company', 'Show', 'Venue', 'PriceTier', 'Deal'] as NodeLabel[]).map((label) => {
              const meta = NODE_STYLE_META[label];
              const count = classCounts[label] ?? 0;
              return (
                <div key={label} className="grid grid-cols-12 items-center gap-4 py-3.5 text-sm">
                  <div className="col-span-4 flex items-center gap-2.5 sm:col-span-3">
                    <span
                      className="inline-block h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: meta.color }}
                    />
                    <span className="font-medium text-[var(--color-ink)]">{meta.labelKo}</span>
                  </div>
                  <div className="col-span-3 font-mono text-xs text-[var(--color-ink-muted)] sm:col-span-2">
                    {label}
                  </div>
                  <div className="hidden text-xs text-[var(--color-ink-secondary)] sm:col-span-5 sm:block">
                    {meta.desc}
                  </div>
                  <div className="col-span-5 text-right font-mono text-xs font-medium text-[var(--color-ink)] tabular-nums sm:col-span-2">
                    {count}개
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </div>
  );
}
