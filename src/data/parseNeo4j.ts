import type {
  EnrichedShow,
  GraphNode,
  GraphRelationship,
  NodeLabel,
  ParsedGraph,
  QueryPresetId,
  RelationshipType,
} from '../types/ontology';

export const NEO4J_ASSET_PATH = '/assets/aistudio/neo4j_query_table_data_2026-12-29_e2967c68.json';

interface RawExportEntry {
  data: string;
}

interface RawNodeRecord {
  type: 'node';
  id: string;
  labels: string[];
  properties: Record<string, string | number | undefined>;
}

interface RawRelRecord {
  type: 'relationship';
  id: string;
  label: string;
  properties?: Record<string, string | number | undefined>;
  start: RawNodeRecord;
  end: RawNodeRecord;
}

export function formatShowName(name: string): string {
  return name.replace(/_\d{4}$/, '');
}

export function formatKrw(amount: number): string {
  return `${amount.toLocaleString('ko-KR')}원`;
}

export function parseNeo4jExport(rawJsonText: string): ParsedGraph {
  const entries = JSON.parse(rawJsonText) as RawExportEntry[];
  const nodeMap = new Map<string, GraphNode>();
  const relationships: GraphRelationship[] = [];

  for (const entry of entries) {
    if (!entry.data) continue;
    const lines = entry.data
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    for (const line of lines) {
      const record = JSON.parse(line) as RawNodeRecord | RawRelRecord;
      if (record.type === 'node') {
        const label = (record.labels[0] || record.properties.class || 'Show') as NodeLabel;
        const node: GraphNode = {
          id: record.id,
          gid: String(record.properties.gid ?? record.id),
          label,
          name: String(record.properties.name ?? ''),
          properties: record.properties,
        };
        nodeMap.set(node.id, node);
      } else if (record.type === 'relationship') {
        const startLabel = (record.start.labels[0] || record.start.properties.class || 'Show') as NodeLabel;
        const endLabel = (record.end.labels[0] || record.end.properties.class || 'Show') as NodeLabel;
        relationships.push({
          id: record.id,
          type: record.label as RelationshipType,
          startId: record.start.id,
          endId: record.end.id,
          startGid: String(record.start.properties.gid ?? record.start.id),
          endGid: String(record.end.properties.gid ?? record.end.id),
          startLabel,
          endLabel,
          startName: String(record.start.properties.name ?? ''),
          endName: String(record.end.properties.name ?? ''),
          properties: record.properties ?? {},
        });
      }
    }
  }

  const nodes = Array.from(nodeMap.values());
  const nodeById: Record<string, GraphNode> = {};
  const nodeByGid: Record<string, GraphNode> = {};

  for (const node of nodes) {
    nodeById[node.id] = node;
    nodeByGid[node.gid] = node;
  }

  const tierOrder: Record<string, number> = { P001: 1, P002: 2, P003: 3, P004: 4 };

  const shows: EnrichedShow[] = nodes
    .filter((n) => n.label === 'Show')
    .sort((a, b) => a.gid.localeCompare(b.gid))
    .map((showNode) => {
      const producedRel = relationships.find(
        (r) => r.type === 'PRODUCED' && r.endId === showNode.id,
      );
      const venueRel = relationships.find(
        (r) => r.type === 'STAGED_AT' && r.startId === showNode.id,
      );
      const venueNode = venueRel ? nodeById[venueRel.endId] ?? null : null;

      const priceTiers = relationships
        .filter((r) => r.type === 'HAS_PRICE_TIER' && r.startId === showNode.id)
        .map((r) => ({
          gid: r.endGid,
          name: r.endName,
          price: Number(r.properties.price ?? 0),
        }))
        .sort((a, b) => (tierOrder[a.gid] ?? 99) - (tierOrder[b.gid] ?? 99));

      const deals = relationships
        .filter((r) => r.type === 'OFFERS_DEAL' && r.startId === showNode.id)
        .map((r) => {
          const dealNode = nodeById[r.endId];
          return {
            gid: r.endGid,
            name: r.endName,
            type: String(dealNode?.properties.type ?? ''),
            rate: r.properties.rate !== undefined ? Number(r.properties.rate) : undefined,
          };
        })
        .sort((a, b) => a.gid.localeCompare(b.gid));

      return {
        node: showNode,
        gid: showNode.gid,
        name: showNode.name,
        displayName: formatShowName(showNode.name),
        year: Number(showNode.properties.year ?? 2025),
        occupancy: Number(showNode.properties.occupancy ?? 0),
        maxPrice: Number(showNode.properties.maxPrice ?? 0),
        type: String(showNode.properties.type ?? ''),
        pricing: String(showNode.properties.pricing ?? ''),
        rerun: String(showNode.properties.rerun) === 'Y',
        desc: String(showNode.properties.desc ?? ''),
        company: producedRel ? nodeById[producedRel.startId] ?? null : null,
        venue: venueNode
          ? {
              node: venueNode,
              seats: Number(venueNode.properties.seats ?? 0),
              size: String(venueNode.properties.size ?? ''),
              region: String(venueNode.properties.region ?? ''),
            }
          : null,
        priceTiers,
        deals,
        hasPriceIncrease: deals.some((d) => d.name === '정가상향'),
        hasMdPackage: deals.some((d) => d.type === 'MD'),
        hasResidualDiscount: deals.some((d) => d.name === '잔여석할인'),
      };
    });

  return {
    nodes,
    relationships,
    nodeById,
    nodeByGid,
    shows,
    rawText: rawJsonText,
  };
}

export async function loadGraphData(): Promise<ParsedGraph> {
  const response = await fetch(NEO4J_ASSET_PATH);
  if (!response.ok) {
    throw new Error(`데이터 파일을 불러오지 못했습니다 (HTTP ${response.status}).`);
  }
  const rawText = await response.text();
  return parseNeo4jExport(rawText);
}

export function getPresetSubgraph(
  graph: ParsedGraph,
  preset: QueryPresetId,
): { nodeIds: Set<string>; relIds: Set<string> } {
  const nodeIds = new Set<string>();
  const relIds = new Set<string>();

  if (preset === 'all' || preset === 'q4') {
    graph.nodes.forEach((n) => nodeIds.add(n.id));
    graph.relationships.forEach((r) => relIds.add(r.id));
    return { nodeIds, relIds };
  }

  if (preset === 'q1') {
    const midShows = graph.shows.filter((s) => s.venue && s.venue.seats >= 300 && s.venue.seats <= 500);
    const showIds = new Set(midShows.map((s) => s.node.id));
    graph.relationships.forEach((r) => {
      if (showIds.has(r.startId) || showIds.has(r.endId)) {
        relIds.add(r.id);
        nodeIds.add(r.startId);
        nodeIds.add(r.endId);
      }
    });
    return { nodeIds, relIds };
  }

  if (preset === 'q2') {
    graph.relationships.forEach((r) => {
      if (r.type === 'OFFERS_DEAL' || r.type === 'STAGED_AT' || r.type === 'PRODUCED') {
        relIds.add(r.id);
        nodeIds.add(r.startId);
        nodeIds.add(r.endId);
      }
    });
    return { nodeIds, relIds };
  }

  if (preset === 'q3') {
    graph.relationships.forEach((r) => {
      if (r.type === 'HAS_PRICE_TIER' || r.type === 'STAGED_AT' || r.type === 'PRODUCED') {
        relIds.add(r.id);
        nodeIds.add(r.startId);
        nodeIds.add(r.endId);
      }
    });
    return { nodeIds, relIds };
  }

  if (preset === 'q5') {
    const premiereIds = new Set(graph.shows.filter((s) => !s.rerun).map((s) => s.node.id));
    graph.relationships.forEach((r) => {
      if (premiereIds.has(r.startId) || premiereIds.has(r.endId)) {
        relIds.add(r.id);
        nodeIds.add(r.startId);
        nodeIds.add(r.endId);
      }
    });
    // Include 정가상향 and OST·MD패키지 nodes for visual comparison of missing links
    graph.nodes.forEach((n) => {
      if (n.gid === 'D004' || n.gid === 'D005') nodeIds.add(n.id);
    });
    return { nodeIds, relIds };
  }

  return { nodeIds, relIds };
}

export function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function nodesToCsv(nodes: GraphNode[]): string {
  const headers = ['gid', 'neo4j_id', 'class', 'name', 'year', 'type', 'pricing', 'rerun', 'occupancy', 'maxPrice', 'seats', 'size', 'region', 'style', 'desc'];
  const escape = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = nodes.map((n) =>
    [
      n.gid,
      n.id,
      n.label,
      n.name,
      n.properties.year,
      n.properties.type,
      n.properties.pricing,
      n.properties.rerun,
      n.properties.occupancy,
      n.properties.maxPrice,
      n.properties.seats,
      n.properties.size,
      n.properties.region,
      n.properties.style,
      n.properties.desc,
    ]
      .map(escape)
      .join(','),
  );
  return `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
}

export function relationshipsToCsv(rels: GraphRelationship[]): string {
  const headers = ['SourceID', 'SourceClass', 'SourceName', 'Relationship', 'TargetID', 'TargetClass', 'TargetName', 'price', 'rate', 'neo4j_id'];
  const escape = (v: unknown) => {
    const s = String(v ?? '');
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = rels.map((r) =>
    [
      r.startGid,
      r.startLabel,
      r.startName,
      r.type,
      r.endGid,
      r.endLabel,
      r.endName,
      r.properties.price,
      r.properties.rate,
      r.id,
    ]
      .map(escape)
      .join(','),
  );
  return `\uFEFF${headers.join(',')}\n${rows.join('\n')}`;
}
