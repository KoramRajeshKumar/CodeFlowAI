import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFlowchartPdfHtml,
  computeFlowchartLayout,
  wrapLabel,
} from '../src/utils/flowchartLayout.ts';

test('computeFlowchartLayout handles empty graph safely', () => {
  const layout = computeFlowchartLayout({ nodes: [], edges: [] });
  assert.equal(layout.nodes.length, 0);
  assert.equal(layout.edges.length, 0);
  assert.ok(layout.width > 0 && layout.height > 0);
});

test('computeFlowchartLayout routes nested loops with distinct back-edges', () => {
  const layout = computeFlowchartLayout({
    nodes: [
      { id: '1', type: 'start', label: 'Start' },
      { id: '2', type: 'decision', label: 'Outer i < n?' },
      { id: '3', type: 'decision', label: 'Inner j < m?' },
      { id: '4', type: 'process', label: 'sum += a[i][j]' },
      { id: '5', type: 'output', label: 'Print sum' },
      { id: '6', type: 'end', label: 'Stop' },
    ],
    edges: [
      { from: '1', to: '2' },
      { from: '2', to: '3', label: 'Yes' },
      { from: '3', to: '4', label: 'Yes' },
      { from: '4', to: '3' },
      { from: '3', to: '2', label: 'No' },
      { from: '2', to: '5', label: 'No' },
      { from: '5', to: '6' },
    ],
  });

  assert.equal(layout.nodes.length, 6);
  const backEdges = layout.edges.filter((e) => e.isBackEdge);
  assert.equal(backEdges.length, 2);

  // Verify no two nodes share the exact same (x, y) position
  const coords = new Set(layout.nodes.map((n) => `${n.x},${n.y}`));
  assert.equal(coords.size, layout.nodes.length);
});

test('wrapLabel splits long labels into max 3 lines', () => {
  const lines = wrapLabel(
    'Initialize counter i to zero and accumulator sum to zero for loop',
    20
  );
  assert.ok(lines.length >= 2 && lines.length <= 3);
});

test('buildFlowchartPdfHtml escapes special XML characters', () => {
  const layout = computeFlowchartLayout({
    nodes: [{ id: '1', type: 'decision', label: 'a < b & c > 0?' }],
    edges: [],
  });
  const html = buildFlowchartPdfHtml(layout, 'Test <App>');
  assert.ok(html.includes('a &lt; b &amp; c &gt; 0?'));
  assert.ok(html.includes('Test &lt;App&gt;'));
  assert.ok(!html.includes('<App>'));
});
