import type {
  FlowchartData,
  FlowchartEdge,
  FlowchartNode,
  FlowchartNodeType,
} from '../types/analysis';

export interface PositionedNode extends FlowchartNode {
  x: number;
  y: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
}

export interface RoutedEdge {
  from: string;
  to: string;
  label?: string;
  path: string;
  arrowPath: string;
  labelX: number;
  labelY: number;
  isBackEdge: boolean;
}

export interface FlowchartLayout {
  nodes: PositionedNode[];
  edges: RoutedEdge[];
  width: number;
  height: number;
}

const NODE_WIDTH = 176;
const NODE_HEIGHT: Record<FlowchartNodeType, number> = {
  start: 50,
  end: 50,
  input: 56,
  output: 56,
  process: 58,
  decision: 82,
};

const H_GAP = 56;
const V_GAP = 48;
const PADDING_X = 72;
const PADDING_Y = 36;

export function wrapLabel(label: string, maxChars = 22): string[] {
  const clean = label.replace(/\r/g, '').trim();
  if (!clean) return [''];
  const rawLines = clean.split('\n');
  const result: string[] = [];

  for (const raw of rawLines) {
    const words = raw.trim().split(/\s+/);
    let current = '';
    for (const word of words) {
      if (!current) {
        current = word;
      } else if (`${current} ${word}`.length <= maxChars) {
        current = `${current} ${word}`;
      } else {
        result.push(current);
        current = word;
      }
    }
    if (current) result.push(current);
  }
  return result.slice(0, 3);
}

export function computeFlowchartLayout(data: FlowchartData): FlowchartLayout {
  if (!data.nodes.length) {
    return { nodes: [], edges: [], width: 320, height: 200 };
  }

  const nodeMap = new Map<string, FlowchartNode>();
  for (const n of data.nodes) {
    nodeMap.set(n.id, n);
  }

  const adj = new Map<string, FlowchartEdge[]>();
  for (const e of data.edges) {
    const list = adj.get(e.from) ?? [];
    list.push(e);
    adj.set(e.from, list);
  }

  // 1. BFS to assign layers (rows) and columns, detecting loop back-edges
  const startNode =
    data.nodes.find((n) => n.type === 'start') ?? data.nodes[0];
  const layerOf = new Map<string, number>();
  const colOf = new Map<string, number>();
  const rowOccupancy = new Map<number, Set<number>>();

  const reserveCol = (layer: number, desiredCol: number): number => {
    const used = rowOccupancy.get(layer) ?? new Set<number>();
    let col = desiredCol;
    while (used.has(col)) {
      col += 1;
    }
    used.add(col);
    rowOccupancy.set(layer, used);
    return col;
  };

  layerOf.set(startNode.id, 0);
  colOf.set(startNode.id, reserveCol(0, 0));

  const queue: string[] = [startNode.id];
  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currLayer = layerOf.get(curr) ?? 0;
    const currCol = colOf.get(curr) ?? 0;
    const edges = adj.get(curr) ?? [];

    edges.forEach((edge, idx) => {
      if (!nodeMap.has(edge.to)) return;
      if (layerOf.has(edge.to)) return; // Already placed (either merge or back-edge)

      const nextLayer = currLayer + 1;
      const desiredCol =
        edges.length > 1 ? currCol + idx : currCol;
      layerOf.set(edge.to, nextLayer);
      colOf.set(edge.to, reserveCol(nextLayer, desiredCol));
      queue.push(edge.to);
    });
  }

  // Place any disconnected nodes
  let maxLayer = Math.max(0, ...Array.from(layerOf.values()));
  for (const n of data.nodes) {
    if (!layerOf.has(n.id)) {
      maxLayer += 1;
      layerOf.set(n.id, maxLayer);
      colOf.set(n.id, reserveCol(maxLayer, 0));
    }
  }

  // 2. Compute Y coordinates per layer
  const maxCol = Math.max(0, ...Array.from(colOf.values()));
  const layerHeights = new Map<number, number>();
  for (const n of data.nodes) {
    const l = layerOf.get(n.id) ?? 0;
    const h = NODE_HEIGHT[n.type] ?? 56;
    layerHeights.set(l, Math.max(layerHeights.get(l) ?? 0, h));
  }

  const layerY = new Map<number, number>();
  let currY = PADDING_Y;
  for (let l = 0; l <= maxLayer; l += 1) {
    layerY.set(l, currY);
    currY += (layerHeights.get(l) ?? 56) + V_GAP;
  }

  // 3. Position all nodes
  const positionedMap = new Map<string, PositionedNode>();
  const positionedNodes: PositionedNode[] = data.nodes.map((n) => {
    const l = layerOf.get(n.id) ?? 0;
    const c = colOf.get(n.id) ?? 0;
    const height = NODE_HEIGHT[n.type] ?? 56;
    const rowH = layerHeights.get(l) ?? height;
    const x = PADDING_X + c * (NODE_WIDTH + H_GAP);
    const y = (layerY.get(l) ?? PADDING_Y) + (rowH - height) / 2;

    const pos: PositionedNode = {
      ...n,
      x,
      y,
      width: NODE_WIDTH,
      height,
      cx: x + NODE_WIDTH / 2,
      cy: y + height / 2,
    };
    positionedMap.set(n.id, pos);
    return pos;
  });

  // 4. Route edges (including nested-loop back-edges on dedicated side lanes)
  let backEdgeCount = 0;
  const maxRightX =
    PADDING_X + (maxCol + 1) * NODE_WIDTH + maxCol * H_GAP;

  const routedEdges: RoutedEdge[] = [];
  for (const edge of data.edges) {
    const from = positionedMap.get(edge.from);
    const to = positionedMap.get(edge.to);
    if (!from || !to) continue;

    const isBackEdge = to.y <= from.y;

    if (isBackEdge) {
      backEdgeCount += 1;
      const laneX =
        backEdgeCount % 2 === 1
          ? PADDING_X - 24 - Math.floor(backEdgeCount / 2) * 18
          : maxRightX + 24 + Math.floor((backEdgeCount - 1) / 2) * 18;
      const goLeft = laneX < from.cx;
      const startX = goLeft ? from.x : from.x + from.width;
      const startY = from.cy;
      const endX = goLeft ? to.x : to.x + to.width;
      const endY = to.cy;

      const path = `M ${startX} ${startY} L ${laneX} ${startY} L ${laneX} ${endY} L ${endX} ${endY}`;
      const arrowPath = goLeft
        ? `M ${endX - 8} ${endY - 5} L ${endX} ${endY} L ${endX - 8} ${endY + 5} Z`
        : `M ${endX + 8} ${endY - 5} L ${endX} ${endY} L ${endX + 8} ${endY + 5} Z`;
      routedEdges.push({
        from: edge.from,
        to: edge.to,
        label: edge.label,
        path,
        arrowPath,
        labelX: laneX + (goLeft ? -16 : 16),
        labelY: (startY + endY) / 2,
        isBackEdge: true,
      });
    } else if (Math.abs(from.cx - to.cx) < 2) {
      // Straight vertical arrow
      const startX = from.cx;
      const startY = from.y + from.height;
      const endX = to.cx;
      const endY = to.y;
      routedEdges.push({
        from: edge.from,
        to: edge.to,
        label: edge.label,
        path: `M ${startX} ${startY} L ${endX} ${endY}`,
        arrowPath: `M ${endX - 5} ${endY - 8} L ${endX} ${endY} L ${endX + 5} ${endY - 8} Z`,
        labelX: startX + 14,
        labelY: (startY + endY) / 2,
        isBackEdge: false,
      });
    } else {
      // Branch elbow connector (e.g. Decision "No" branch)
      const startX = to.cx > from.cx ? from.x + from.width : from.x;
      const startY = from.cy;
      const endX = to.cx;
      const endY = to.y;
      routedEdges.push({
        from: edge.from,
        to: edge.to,
        label: edge.label,
        path: `M ${startX} ${startY} L ${endX} ${startY} L ${endX} ${endY}`,
        arrowPath: `M ${endX - 5} ${endY - 8} L ${endX} ${endY} L ${endX + 5} ${endY - 8} Z`,
        labelX: (startX + endX) / 2,
        labelY: startY - 8,
        isBackEdge: false,
      });
    }
  }

  const totalWidth = Math.max(
    maxRightX + PADDING_X + Math.ceil(backEdgeCount / 2) * 20,
    340
  );
  const totalHeight = currY + PADDING_Y;

  return {
    nodes: positionedNodes,
    edges: routedEdges,
    width: totalWidth,
    height: totalHeight,
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildFlowchartPdfHtml(
  layout: FlowchartLayout,
  title: string
): string {
  const nodesSvg = layout.nodes
    .map((n) => {
      const lines = wrapLabel(n.label);
      const textStartY = n.cy - ((lines.length - 1) * 14) / 2 + 4;
      const textSvg = lines
        .map(
          (line, idx) =>
            `<text x="${n.cx}" y="${textStartY + idx * 14}" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="600" fill="#0F172A">${escapeXml(line)}</text>`
        )
        .join('');

      if (n.type === 'start' || n.type === 'end') {
        return `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${n.height / 2}" fill="#EEF2FF" stroke="#4F46E5" stroke-width="2" />${textSvg}`;
      }
      if (n.type === 'input' || n.type === 'output') {
        const skew = 16;
        const pts = `${n.x + skew},${n.y} ${n.x + n.width},${n.y} ${n.x + n.width - skew},${n.y + n.height} ${n.x},${n.y + n.height}`;
        return `<polygon points="${pts}" fill="#ECFDF5" stroke="#059669" stroke-width="2" />${textSvg}`;
      }
      if (n.type === 'decision') {
        const pts = `${n.cx},${n.y} ${n.x + n.width},${n.cy} ${n.cx},${n.y + n.height} ${n.x},${n.cy}`;
        return `<polygon points="${pts}" fill="#FFFBEB" stroke="#D97706" stroke-width="2" />${textSvg}`;
      }
      return `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="8" fill="#F8FAFC" stroke="#475569" stroke-width="2" />${textSvg}`;
    })
    .join('');

  const edgesSvg = layout.edges
    .map((e) => {
      const lbl = e.label
        ? `<text x="${e.labelX}" y="${e.labelY}" text-anchor="middle" font-family="sans-serif" font-size="11" font-weight="700" fill="#4F46E5">${escapeXml(e.label)}</text>`
        : '';
      return `<path d="${e.path}" fill="none" stroke="#64748B" stroke-width="2" marker-end="url(#arrow)" />${lbl}`;
    })
    .join('');

  return `<!DOCTYPE html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: sans-serif; padding: 24px; color: #0F172A; }
      h1 { font-size: 18px; margin-bottom: 16px; }
      svg { max-width: 100%; height: auto; }
    </style>
  </head>
  <body>
    <h1>CodeFlow AI Flowchart — ${escapeXml(title)}</h1>
    <svg viewBox="0 0 ${layout.width} ${layout.height}" width="${layout.width}" height="${layout.height}" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748B" />
        </marker>
      </defs>
      ${edgesSvg}
      ${nodesSvg}
    </svg>
  </body>
</html>`;
}
