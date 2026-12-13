import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { FlowchartData } from '@/types/analysis';
import { showAlert } from '@/utils/alert';
import {
  buildFlowchartPdfHtml,
  computeFlowchartLayout,
  wrapLabel,
} from '@/utils/flowchartLayout';

interface WebFlowchartViewerProps {
  flowchart: FlowchartData | null;
  title: string;
}

export function WebFlowchartViewer({
  flowchart,
  title,
}: WebFlowchartViewerProps) {
  const { colors } = useTheme();
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);

  const layout = useMemo(
    () =>
      flowchart
        ? computeFlowchartLayout(flowchart)
        : { nodes: [], edges: [], width: 340, height: 220 },
    [flowchart]
  );

  if (!flowchart || flowchart.nodes.length === 0) {
    return (
      <View
        style={[
          styles.emptyCard,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.body, { color: colors.textMuted }]}>
          No flowchart data available for this program.
        </Text>
      </View>
    );
  }

  const handleZoomOut = () =>
    setZoom((z) => Math.max(0.4, +(z - 0.15).toFixed(2)));
  const handleZoomIn = () =>
    setZoom((z) => Math.min(2.4, +(z + 0.15).toFixed(2)));

  const handleFitToScreen = () => {
    const el = viewportRef.current;
    if (!el) {
      setZoom(1);
      setPan({ x: 0, y: 0 });
      return;
    }
    const rect = el.getBoundingClientRect();
    const fitW = (rect.width - 32) / layout.width;
    const fitH = (rect.height - 32) / layout.height;
    const nextZoom = Math.max(0.4, Math.min(1.4, +Math.min(fitW, fitH).toFixed(2)));
    setZoom(nextZoom);
    setPan({ x: 0, y: 0 });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    setIsDragging(true);
    const startX = e.clientX - pan.x;
    const startY = e.clientY - pan.y;

    const onMove = (moveEvent: PointerEvent) => {
      setPan({
        x: moveEvent.clientX - startX,
        y: moveEvent.clientY - startY,
      });
    };

    const onUp = () => {
      setIsDragging(false);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const handleExportPng = () => {
    setExporting('png');
    try {
      const html = buildFlowchartPdfHtml(layout, title);
      const svgMatch = html.match(/<svg[\s\S]*?<\/svg>/i);
      if (!svgMatch) throw new Error('SVG markup missing.');
      const svgBlob = new Blob([svgMatch[0]], {
        type: 'image/svg+xml;charset=utf-8',
      });
      const url = URL.createObjectURL(svgBlob);
      const img = new window.Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = layout.width * 2;
        canvas.height = layout.height * 2;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const pngUrl = canvas.toDataURL('image/png');
          const a = document.createElement('a');
          a.href = pngUrl;
          a.download = `${title.replace(/[^a-z0-9]/gi, '_') || 'flowchart'}.png`;
          a.click();
        }
        URL.revokeObjectURL(url);
        setExporting(null);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        setExporting(null);
      };
      img.src = url;
    } catch (err) {
      setExporting(null);
      showAlert(
        'PNG Export Failed',
        err instanceof Error ? err.message : 'Could not export PNG.'
      );
    }
  };

  const handleExportPdf = async () => {
    setExporting('pdf');
    try {
      const html = buildFlowchartPdfHtml(layout, title);
      await Print.printAsync({ html });
    } catch (err) {
      showAlert(
        'PDF Export Failed',
        err instanceof Error ? err.message : 'Could not export PDF.'
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Interactive Toolbar */}
      <View style={styles.toolbar}>
        <View style={styles.group}>
          <Pressable
            onPress={handleZoomOut}
            style={[
              styles.toolBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="remove" size={15} color={colors.textPrimary} />
          </Pressable>
          <Text style={[styles.zoomLabel, { color: colors.textPrimary }]}>
            {Math.round(zoom * 100)}%
          </Text>
          <Pressable
            onPress={handleZoomIn}
            style={[
              styles.toolBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="add" size={15} color={colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={handleFitToScreen}
            style={[
              styles.toolBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="scan-outline" size={14} color={colors.textPrimary} />
            <Text style={[styles.toolText, { color: colors.textPrimary }]}>
              Fit
            </Text>
          </Pressable>
        </View>

        <View style={styles.group}>
          <Pressable
            onPress={handleExportPng}
            disabled={exporting !== null}
            style={[
              styles.toolBtn,
              { backgroundColor: colors.primarySoft, borderColor: colors.primary },
            ]}
          >
            <Ionicons name="image-outline" size={14} color={colors.primary} />
            <Text style={[styles.toolText, { color: colors.primary }]}>
              {exporting === 'png' ? 'Saving...' : 'PNG'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleExportPdf}
            disabled={exporting !== null}
            style={[
              styles.toolBtn,
              { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
          >
            <Ionicons
              name="document-text-outline"
              size={14}
              color={colors.primaryText}
            />
            <Text style={[styles.toolText, { color: colors.primaryText }]}>
              {exporting === 'pdf' ? 'Printing...' : 'PDF'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Drag-to-Pan & Zoom Canvas */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        style={{
          height: 460,
          width: '100%',
          overflow: 'hidden',
          borderRadius: 8,
          border: `1px solid ${colors.border}`,
          backgroundColor: colors.editorBackground,
          cursor: isDragging ? 'grabbing' : 'grab',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          userSelect: 'none',
        }}
      >
        <div
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
            transformOrigin: 'center center',
            transition: isDragging ? 'none' : 'transform 0.12s ease-out',
          }}
        >
          <Svg
            width={layout.width}
            height={layout.height}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
          >
            {layout.edges.map((edge, idx) => {
              const strokeColor = edge.isBackEdge
                ? colors.primary
                : colors.textSecondary;
              return (
                <React.Fragment key={`${edge.from}-${edge.to}-${idx}`}>
                  <Path
                    d={edge.path}
                    fill="none"
                    stroke={strokeColor}
                    strokeWidth={2}
                    strokeDasharray={edge.isBackEdge ? '5,4' : undefined}
                  />
                  <Path d={edge.arrowPath} fill={strokeColor} />
                  {edge.label ? (
                    <SvgText
                      x={edge.labelX}
                      y={edge.labelY}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight="700"
                      fill={
                        edge.label.toLowerCase() === 'yes'
                          ? colors.success
                          : edge.label.toLowerCase() === 'no'
                            ? colors.error
                            : colors.primary
                      }
                    >
                      {edge.label}
                    </SvgText>
                  ) : null}
                </React.Fragment>
              );
            })}

            {layout.nodes.map((n) => {
              const lines = wrapLabel(n.label);
              const textStartY = n.cy - ((lines.length - 1) * 14) / 2 + 4;

              let shape: React.ReactNode;
              if (n.type === 'start' || n.type === 'end') {
                shape = (
                  <Rect
                    x={n.x}
                    y={n.y}
                    width={n.width}
                    height={n.height}
                    rx={n.height / 2}
                    fill={colors.primarySoft}
                    stroke={colors.primary}
                    strokeWidth={2}
                  />
                );
              } else if (n.type === 'input' || n.type === 'output') {
                const skew = 16;
                const pts = `${n.x + skew},${n.y} ${n.x + n.width},${n.y} ${
                  n.x + n.width - skew
                },${n.y + n.height} ${n.x},${n.y + n.height}`;
                shape = (
                  <Polygon
                    points={pts}
                    fill={colors.successSoft}
                    stroke={colors.success}
                    strokeWidth={2}
                  />
                );
              } else if (n.type === 'decision') {
                const pts = `${n.cx},${n.y} ${n.x + n.width},${n.cy} ${
                  n.cx
                },${n.y + n.height} ${n.x},${n.cy}`;
                shape = (
                  <Polygon
                    points={pts}
                    fill={colors.warningSoft}
                    stroke={colors.warning}
                    strokeWidth={2}
                  />
                );
              } else {
                shape = (
                  <Rect
                    x={n.x}
                    y={n.y}
                    width={n.width}
                    height={n.height}
                    rx={8}
                    fill={colors.surfaceElevated}
                    stroke={colors.textSecondary}
                    strokeWidth={2}
                  />
                );
              }

              return (
                <React.Fragment key={n.id}>
                  {shape}
                  {lines.map((line, lIdx) => (
                    <SvgText
                      key={`${n.id}-${lIdx}`}
                      x={n.cx}
                      y={textStartY + lIdx * 14}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight="600"
                      fill={colors.textPrimary}
                    >
                      {line}
                    </SvgText>
                  ))}
                </React.Fragment>
              );
            })}
          </Svg>
        </div>
      </div>

      {/* Legend */}
      <Text
        style={[
          Typography.caption,
          { color: colors.textMuted, textAlign: 'center' },
        ]}
      >
        Drag canvas to move • Oval: Start/Stop • Parallelogram: Input/Output •
        Rectangle: Process • Diamond: Decision
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  emptyCard: {
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  card: {
    padding: Spacing.md,
    borderRadius: Radius.lg,
    borderWidth: 1,
    gap: Spacing.md,
  },
  toolbar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  group: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  toolText: {
    fontSize: 12,
    fontWeight: '700',
  },
  zoomLabel: {
    fontSize: 12,
    fontWeight: '700',
    minWidth: 42,
    textAlign: 'center',
  },
});
