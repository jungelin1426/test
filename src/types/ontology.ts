export type NodeLabel = 'Show' | 'Company' | 'Venue' | 'PriceTier' | 'Deal';

export type RelationshipType =
  | 'PRODUCED'
  | 'STAGED_AT'
  | 'HAS_PRICE_TIER'
  | 'OFFERS_DEAL';

export interface BaseNodeProperties {
  gid: string;
  name: string;
  class: NodeLabel;
  desc?: string;
}

export interface ShowProperties extends BaseNodeProperties {
  class: 'Show';
  year: number;
  occupancy: number;
  maxPrice: number;
  source: string;
  type: string; // '창작' | '라이선스'
  pricing: string; // '등급제' | '단일가'
  rerun: string; // 'Y' | 'N'
}

export interface CompanyProperties extends BaseNodeProperties {
  class: 'Company';
  style: string;
}

export interface VenueProperties extends BaseNodeProperties {
  class: 'Venue';
  size: string;
  region: string;
  seats: number;
}

export interface PriceTierProperties extends BaseNodeProperties {
  class: 'PriceTier';
}

export interface DealProperties extends BaseNodeProperties {
  class: 'Deal';
  type: string; // '할인' | 'MD' | '가격인상'
}

export type NodeProperties =
  | ShowProperties
  | CompanyProperties
  | VenueProperties
  | PriceTierProperties
  | DealProperties;

export interface GraphNode {
  id: string;
  gid: string;
  label: NodeLabel;
  name: string;
  properties: Record<string, string | number | undefined>;
}

export interface GraphRelationship {
  id: string;
  type: RelationshipType;
  startId: string;
  endId: string;
  startGid: string;
  endGid: string;
  startLabel: NodeLabel;
  endLabel: NodeLabel;
  startName: string;
  endName: string;
  properties: {
    price?: number;
    rate?: number;
    [key: string]: string | number | undefined;
  };
}

export interface EnrichedShow {
  node: GraphNode;
  gid: string;
  name: string;
  displayName: string;
  year: number;
  occupancy: number;
  maxPrice: number;
  type: string;
  pricing: string;
  rerun: boolean;
  desc: string;
  company: GraphNode | null;
  venue: {
    node: GraphNode;
    seats: number;
    size: string;
    region: string;
  } | null;
  priceTiers: Array<{
    gid: string;
    name: string;
    price: number;
  }>;
  deals: Array<{
    gid: string;
    name: string;
    type: string;
    rate?: number;
  }>;
  hasPriceIncrease: boolean;
  hasMdPackage: boolean;
  hasResidualDiscount: boolean;
}

export interface ParsedGraph {
  nodes: GraphNode[];
  relationships: GraphRelationship[];
  nodeById: Record<string, GraphNode>;
  nodeByGid: Record<string, GraphNode>;
  shows: EnrichedShow[];
  rawText: string;
}

export type AppView = 'overview' | 'graph' | 'queries' | 'comparison' | 'data';

export type QueryPresetId = 'all' | 'q1' | 'q2' | 'q3' | 'q4' | 'q5';
