import type { NodeLabel, QueryPresetId, RelationshipType } from '../types/ontology';

export interface NodeStyleMeta {
  label: NodeLabel;
  labelKo: string;
  color: string;
  softBg: string;
  border: string;
  desc: string;
}

export const NODE_STYLE_META: Record<NodeLabel, NodeStyleMeta> = {
  Company: {
    label: 'Company',
    labelKo: '제작사',
    color: '#2D6A4F',
    softBg: '#EEF5F1',
    border: '#B8D4C7',
    desc: '작품을 기획·제작하는 주체',
  },
  Show: {
    label: 'Show',
    labelKo: '작품',
    color: '#9E2A2B',
    softBg: '#F9EFEF',
    border: '#DFB6B7',
    desc: '2025년 대학로 중소극장 예시 뮤지컬',
  },
  Venue: {
    label: 'Venue',
    labelKo: '공연장',
    color: '#2B4C7E',
    softBg: '#EEF2F7',
    border: '#B7C7DF',
    desc: '실제 판매 좌석 기준 중소극장',
  },
  PriceTier: {
    label: 'PriceTier',
    labelKo: '객석등급',
    color: '#9C6B1E',
    softBg: '#F9F4EA',
    border: '#E1CFAC',
    desc: 'R·S·A석 등급제 또는 전석 단일가',
  },
  Deal: {
    label: 'Deal',
    labelKo: '가격정책',
    color: '#6B4C6E',
    softBg: '#F5F0F6',
    border: '#D3C3D5',
    desc: '할인, OST·MD 패키지, 정가상향 전략',
  },
};

export const REL_LABEL_KO: Record<RelationshipType, string> = {
  PRODUCED: '제작함',
  STAGED_AT: '상연됨',
  HAS_PRICE_TIER: '객석등급',
  OFFERS_DEAL: '가격정책',
};

export interface CoreQuestion {
  number: string;
  question: string;
  path: string;
  outputForm: string;
  preset: QueryPresetId;
}

export const CORE_QUESTIONS: CoreQuestion[] = [
  {
    number: '01',
    question: '비슷한 실질 좌석 수(300~500석)를 가진 중소극장 작품들은 티켓 가격대 구성과 객석 등급 차이를 어떻게 다르게 두는가?',
    path: '(Company)-[:PRODUCED]->(Show)-[:STAGED_AT]->(Venue), (Show)-[:HAS_PRICE_TIER]->(PriceTier)',
    outputForm: '좌석수 구간별 작품·등급·가격대 매트릭스',
    preset: 'q1',
  },
  {
    number: '02',
    question: '가격 정책 조합이 같은 작품끼리 묶으면 어떤 기획사 및 극장 패턴이 보이는가?',
    path: '(Show)-[:OFFERS_DEAL]->(Deal)<-[:OFFERS_DEAL]-(Show), (Company)-[:PRODUCED]->(Show)-[:STAGED_AT]->(Venue)',
    outputForm: '가격 조합 클러스터별 제작사·극장 군집도',
    preset: 'q2',
  },
  {
    number: '03',
    question: '같은 중소극장이라도 좌석 등급을 나눈 작품이 단일가 작품보다 티켓 판매율(점유율)이 높아지는가?',
    path: '(Show)-[:HAS_PRICE_TIER]->(PriceTier), (Show)-[:STAGED_AT]->(Venue)',
    outputForm: '등급제 vs 단일가 객석점유율 비교표',
    preset: 'q3',
  },
];

export interface ResearchQueryItem {
  id: Exclude<QueryPresetId, 'all'>;
  index: string;
  shortTitle: string;
  title: string;
  cypher: string;
  findings: string[];
  interpretations: string[];
  isMissingDataCase?: boolean;
}

export const RESEARCH_QUERIES: ResearchQueryItem[] = [
  {
    id: 'q1',
    index: '질의 1',
    shortTitle: '중극장(300–500석)',
    title: '비슷한 실질 좌석 수(300~500석)를 가진 작품들은 티켓 가격대와 객석 등급을 어떻게 다르게 두는가?',
    cypher: `MATCH p = (s:Show)-[:STAGED_AT]->(v:Venue)
WHERE v.seats >= 300 AND v.seats <= 500
OPTIONAL MATCH p_tier = (s)-[:HAS_PRICE_TIER]->(:PriceTier)
OPTIONAL MATCH p_deal = (s)-[:OFFERS_DEAL]->(:Deal)
OPTIONAL MATCH p_comp = (c:Company)-[:PRODUCED]->(s)
RETURN p, p_tier, p_deal, p_comp;`,
    findings: [
      '300~500석 규모 공연장에 올라간 세 작품(별빛서점_2025, 달의항구_2025, 붉은편지_2025)은 모두 단일가 대신 등급제 객석 구조를 채택하고 있습니다.',
      '달의항구_2025는 R석(88,000원), S석(66,000원), A석(44,000원)의 3단계 등급으로 세분화 폭이 가장 큽니다.',
      '별빛서점_2025(77,000원 / 55,000원)와 붉은편지_2025(70,000원 / 50,000원)는 R석과 S석의 2단계 등급 구조를 사용합니다.',
      '달의항구_2025와 붉은편지_2025는 같은 공연장(예시씨어터, 420석)에 연결되어 있지만, 등급 수와 프로모션 조합이 서로 다릅니다.',
    ],
    interpretations: [
      '예시컴퍼니 가람은 별빛서점_2025와 붉은편지_2025를 함께 제작했지만, 작품별로 정가 방어·MD 축과 잔여석 할인 축으로 전략을 분리했습니다.',
      '달의항구_2025와 별빛서점_2025는 재관람할인·정가상향·OST·MD패키지가 결합되어 정가 방어 및 부가 수익 구조를 띱니다.',
      '붉은편지_2025는 잔여석할인(50%)과 학생할인(30%)만 연결되어 좌석 소진 중심 구성을 보입니다.',
      '원본 보고서에서는 기본 그래프 화면에 가격과 할인율이 보이지 않던 한계가 있었으므로, 이 사이트에서는 관계 속성(price·rate)을 직접 표시해 보완했습니다.',
    ],
  },
  {
    id: 'q2',
    index: '질의 2',
    shortTitle: '정가상향 vs 할인·MD',
    title: '정가를 올린 작품과 할인·MD로 보완한 작품은 재공연 여부와 점유율이 어떻게 다른가?',
    cypher: `MATCH p = (s:Show)-[r:OFFERS_DEAL]->(d:Deal)
WHERE d.name = '정가상향' OR d.type IN ['할인', 'MD']
OPTIONAL MATCH p_venue = (s)-[:STAGED_AT]->(:Venue)
OPTIONAL MATCH p_comp = (c:Company)-[:PRODUCED]->(s)
RETURN p, p_venue, p_comp;`,
    findings: [
      '정가상향에 연결된 작품은 달의항구_2025(91%)와 별빛서점_2025(88%)이며, 두 작품 모두 OST·MD패키지 및 재관람할인과 함께 연결되어 있습니다.',
      '할인 보완 중심 작품은 작은기적_2025(79%), 겨울정원_2025(72%), 붉은편지_2025(64%)로, 정가상향 연결 없이 프로모션 노드에 묶여 있습니다.',
      '재관람할인은 정가상향 병행 작품(달의항구_2025 20%, 별빛서점_2025 30%)과 할인 보완 재공연작(작은기적_2025 30%)을 잇는 공통 노드입니다.',
      '정가상향 병행 작품은 모두 재공연(Y)이며 높은 점유율을 기록한 반면, 할인 중심 작품은 재공연(79%)과 초연(72%, 64%)으로 나뉩니다.',
    ],
    interpretations: [
      '가격 인상 전략은 단독 인상보다 재관람 유도와 부가상품(OST·MD패키지)을 결합하는 형태로 나타나며, 기존 관객 기반이 확보된 작품에서 활용되는 경향이 있습니다.',
      '초연 또는 수요 방어가 필요한 작품은 정가상향 대신 조기예매·학생·잔여석 할인 등 좌석 소진형 프로모션에 의존하는 구조를 보입니다.',
      '예시씨어터의 달의항구_2025(91%)와 붉은편지_2025(64%)는 동일 극장이라도 재공연 여부와 프로모션 조합에 따라 27%p의 점유율 격차가 발생합니다.',
      '인과관계 단정보다는 정가상향·MD 병행과 할인 중심 운영의 공존 패턴으로 해석하는 것이 적절합니다.',
    ],
  },
  {
    id: 'q3',
    index: '질의 3',
    shortTitle: '등급제 vs 단일가',
    title: '좌석 등급을 나눈 작품과 단일가 작품의 객석점유율은 어떻게 다른가?',
    cypher: `MATCH p = (s:Show)-[r:HAS_PRICE_TIER]->(pt:PriceTier)
OPTIONAL MATCH p_venue = (s)-[:STAGED_AT]->(:Venue)
OPTIONAL MATCH p_comp = (c:Company)-[:PRODUCED]->(s)
RETURN p, p_venue, p_comp;`,
    findings: [
      '전체 5개 작품은 객석 등급 구조에 따라 등급제(달의항구_2025, 별빛서점_2025, 붉은편지_2025)와 단일가(작은기적_2025, 겨울정원_2025)로 완전히 분리됩니다.',
      '등급제 그룹은 모두 중극장 계열(예시씨어터 420석, 예시아트홀 1관 380석), 단일가 그룹은 모두 소극장 계열(예시아트홀 2관 210석, 예시스테이지 180석)에 배치됩니다.',
      '객석점유율은 등급제 그룹이 64%~91%(평균 77.7%), 단일가 그룹이 72%~79%(평균 75.5%)로 평균 차이는 2.2%p지만 등급제의 편차(27%p)가 훨씬 큽니다.',
      '예시프로덕션 다온은 단일가 그룹에만, 예시컴퍼니 누리와 가람은 등급제 그룹에만 연결되어 제작사 성향과 강하게 맞물려 있습니다.',
    ],
    interpretations: [
      '등급제와 단일가의 점유율 차이는 가격제 자체보다 극장 규모(좌석 수) 및 작품 포지셔닝과 강하게 겹쳐 나타납니다.',
      '등급제 내부에서도 붉은편지_2025(64%)는 낮은 점유율을 기록해, 등급 세분화만으로는 흥행을 보장하지 않음을 보여줍니다.',
      '단일가 그룹은 소극장 환경에서 70%대 중후반의 비교적 안정적인 점유율을 유지하는 구조로 해석됩니다.',
      '향후 실데이터 확장 시에는 극장 규모와 재공연 여부를 통제한 상태에서 점유율 차이를 재검증할 필요가 있습니다.',
    ],
  },
  {
    id: 'q4',
    index: '질의 4',
    shortTitle: '제작사별 전략',
    title: '제작사별로 어떤 가격·판촉 전략을 조합해 쓰는가?',
    cypher: `MATCH p_comp = (c:Company)-[:PRODUCED]->(s:Show)
OPTIONAL MATCH p_tier = (s)-[:HAS_PRICE_TIER]->(:PriceTier)
OPTIONAL MATCH p_deal = (s)-[:OFFERS_DEAL]->(:Deal)
OPTIONAL MATCH p_venue = (s)-[:STAGED_AT]->(:Venue)
RETURN p_comp, p_tier, p_deal, p_venue;`,
    findings: [
      '예시컴퍼니 누리는 단일 라이선스 작품(달의항구_2025)을 중극장(예시씨어터)에서 3단계 등급제(R·S·A석)와 정가상향·OST·MD패키지·재관람할인(20%)으로 운영합니다.',
      '예시컴퍼니 가람은 두 창작 작품 모두 중극장·2단계 등급제(R·S석)지만, 별빛서점_2025는 정가상향·MD·재관람(30%), 붉은편지_2025는 잔여석(50%)·학생(30%)으로 분리됩니다.',
      '예시프로덕션 다온은 두 작품 모두 소극장 전석 단일가로 운영하며, 작은기적_2025는 재관람(30%)·조기예매(15%), 겨울정원_2025는 조기예매(20%)·잔여석(40%)·학생(20%)을 묶었습니다.',
    ],
    interpretations: [
      '소극장 단일가 제작사(다온)는 할인 기반, 중극장 등급제 제작사(누리·가람)는 정가상향·MD 병행 또는 할인 방어 전략을 선택하는 경향이 뚜렷합니다.',
      '예시컴퍼니 가람처럼 동일 제작사 내에서도 재공연 여부에 따라 인상·MD 축과 할인 축이 혼재할 수 있어 제작사 성향만으로 전략을 단정하기 어렵습니다.',
      '관계 속성(price·rate)을 결합해야 전략 간 실질 마진 및 객단가 차이를 정확히 비교할 수 있습니다.',
    ],
  },
  {
    id: 'q5',
    index: '질의 5',
    shortTitle: '회색도시_2025 결손',
    title: '초연 정가상향의 신뢰 검증: 라이선스 초연(회색도시_2025)이 정가상향과 MD를 결합할 때, 창작 초연 대비 할인 의존도가 어떻게 갈리는가?',
    cypher: `// 데이터 결손 검증용 질의 (현재 스냅샷 기준)
MATCH (s:Show)
WHERE s.rerun = 'N' OR s.name = '회색도시_2025'
OPTIONAL MATCH (s)-[r:OFFERS_DEAL]->(d:Deal)
RETURN s.gid, s.name, s.type, s.pricing, collect({deal: d.name, type: d.type, rate: r.rate}) AS deals;`,
    findings: [
      '첨부된 Neo4j JSON 스냅샷 전체(22개 노드)를 검사한 결과, 비교 대상인 라이선스 초연작 「회색도시_2025」 노드가 누락되어 있습니다.',
      '현재 데이터셋에 존재하는 초연작(rerun = N)은 창작 뮤지컬 2편(겨울정원_2025, 붉은편지_2025)뿐이며, 두 작품 모두 정가상향·OST·MD패키지가 없고 잔여석할인(40%, 50%)에 의존합니다.',
    ],
    interpretations: [
      '초연 단계에서 라이선스 IP의 신뢰도가 정가상향·MD 결합을 정당화할 수 있는지 검증하려면 「회색도시_2025」의 노드 및 가격·할인 간선 적재가 선행되어야 합니다.',
      '보고서에 기록된 "회색도시 누락 RE" 메모를 데이터 품질 검증 사례로 보존하여, 그래프 분석에서 누락 데이터를 추측으로 채우지 않고 결손 상태로 투명하게 드러냈습니다.',
    ],
    isMissingDataCase: true,
  },
];

export const SCHEMA_RECONCILIATION = [
  {
    item: '공연장 클래스 & 관계',
    planDraft: 'Show -[STAGED_AT]-> Price (기획안 표 오기재)',
    actualJson: 'Show -[STAGED_AT]-> Venue',
    note: '실제 Neo4j 적재 데이터에서는 Venue 클래스(V001~V004)로 정상 분리됨',
  },
  {
    item: '객석 등급 관계명',
    planDraft: 'HAS_TIER (Show -> Tier)',
    actualJson: 'HAS_PRICE_TIER (Show -> PriceTier, 속성: price)',
    note: '정가 수치가 노드 속성이 아닌 관계 속성 price에 기록되어 재사용성이 높음',
  },
  {
    item: '가격 정책 관계명',
    planDraft: 'USES_STRATEGY (Price -> Deal)',
    actualJson: 'OFFERS_DEAL (Show -> Deal, 선택 속성: rate)',
    note: '작품에서 할인·MD·가격인상 노드로 직접 연결되며 할인율이 rate 속성에 저장됨',
  },
  {
    item: '작품 수 및 범위',
    planDraft: '파일럿 목표: 2025년 대학로 100~500석 10편',
    actualJson: '예시 데이터 5편 (S001~S005) · 회색도시_2025 미수록',
    note: '실데이터 10편 확장 전 구조 검증용 [예시] 스냅샷 상태',
  },
];
