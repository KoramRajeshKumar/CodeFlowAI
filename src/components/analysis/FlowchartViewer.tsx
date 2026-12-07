import { Ionicons } from '@expo/vector-icons';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import React, { useMemo, useRef, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, {
  Path,
  Polygon,
  Rect,
  Text as SvgText,
} from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing, Typography } from '@/theme/tokens';
import { FlowchartData } from '@/types/analysis';
import { showAlert } from '@/utils/alert';
import {
  buildFlowchartPdfHtml,
  computeFlowchartLayout,
  wrapLabel,
} from '@/utils/flowchartLayout';

interface FlowchartViewerProps {
  flowchart: FlowchartData | null;
  title: string;
}

export function FlowchartViewer({ flowchart, title }: FlowchartViewerProps) {
  const { colors } = useTheme();
  const [zoom, setZoom] = useState(1);
  const [exporting, setExporting] = useState<'png' | 'pdf' | null>(null);
  const svgContainerRef = useRef<React.ComponentRef<typeof View>>(null);

  const layout = useMemo(
    () =>
      flowchart
        ? computeFlowchartLayout(flowchart)
        : { nodes: [], edges: [], width: 320, height: 200 },
    [flowchart]
  );

  if (!flowchart || flowchart.nodes.length === 0) {
    return (
      <View
        style={[
          styles.card,
          { backgroundColor: colors.surface, borderColor: colors.border },
        ]}
      >
        <Text style={[Typography.body, { color: colors.textMuted }]}>
          No flowchart data available for this program.
        </Text>
      </View>
    );
  }

  const handleZoomOut = () => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)));
  const handleZoomIn = () => setZoom((z) => Math.min(2.0, +(z + 0.2).toFixed(1)));
  const handleZoomReset = () => setZoom(1);

  const handleExportPng = async () => {
    setExporting('png');
    try {
      if (Platform.OS === 'web' && typeof document !== 'undefined') {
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
        };
        img.src = url;
        return;
      }

      if (!svgContainerRef.current) return;
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { captureRef } = require('react-native-view-shot') as typeof import('react-native-view-shot');
      const uri = await captureRef(svgContainerRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
      });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/png',
          dialogTitle: `${title} Flowchart (PNG)`,
        });
      } else {
        showAlert('Saved PNG', `Flowchart saved to: ${uri}`);
      }
    } catch (err) {
      showAlert(
        'PNG Export Failed',
        err instanceof Error ? err.message : 'Could not export PNG.'
      );
    } finally {
      setExporting(null);
    }
  };

  const handleExportPdf = async () => {
    setExporting('pdf');
    try {
      const html = buildFlowchartPdfHtml(layout, title);
      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
        return;
      }
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: `${title} Flowchart (PDF)`,
        });
      } else {
        showAlert('Saved PDF', `Flowchart saved to: ${uri}`);
      }
    } catch (err) {
      showAlert(
        'PDF Export Failed',
        err instanceof Error ? err.message : 'Could not export PDF.'
      );
    } finally {
      setExporting(null);
    }
  };

  const scaledWidth = layout.width * zoom;
  const scaledHeight = layout.height * zoom;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {/* Toolbar: Zoom & Export */}
      <View style={styles.toolbar}>
        <View style={styles.zoomGroup}>
          <Pressable
            onPress={handleZoomOut}
            style={[
              styles.toolBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="remove" size={16} color={colors.textPrimary} />
          </Pressable>
          <Pressable
            onPress={handleZoomReset}
            style={[
              styles.toolBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.toolText, { color: colors.textPrimary }]}>
              {Math.round(zoom * 100)}%
            </Text>
          </Pressable>
          <Pressable
            onPress={handleZoomIn}
            style={[
              styles.toolBtn,
              { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
            ]}
          >
            <Ionicons name="add" size={16} color={colors.textPrimary} />
          </Pressable>
        </View>

        <View style={styles.exportGroup}>
          <Pressable
            onPress={handleExportPng}
            disabled={exporting !== null}
            style={[
              styles.exportBtn,
              { backgroundColor: colors.primarySoft, borderColor: colors.primary },
            ]}
          >
            <Ionicons name="image-outline" size={14} color={colors.primary} />
            <Text style={[styles.exportText, { color: colors.primary }]}>
              {exporting === 'png' ? '...' : 'PNG'}
            </Text>
          </Pressable>

          <Pressable
            onPress={handleExportPdf}
            disabled={exporting !== null}
            style={[
              styles.exportBtn,
              { backgroundColor: colors.primary, borderColor: colors.primary },
            ]}
          >
            <Ionicons
              name="document-text-outline"
              size={14}
              color={colors.primaryText}
            />
            <Text style={[styles.exportText, { color: colors.primaryText }]}>
              {exporting === 'pdf' ? '...' : 'PDF'}
            </Text>
          </Pressable>
        </View>
      </View>

      {/* Scrollable/Pannable SVG Canvas */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator
        style={[
          styles.canvasScroll,
          {
            backgroundColor: colors.editorBackground,
            borderColor: colors.border,
          },
        ]}
      >
        <ScrollView nestedScrollEnabled showsVerticalScrollIndicator>
          <View
            ref={svgContainerRef}
            collapsable={false}
            style={{
              width: scaledWidth,
              height: scaledHeight,
              backgroundColor: colors.editorBackground,
            }}
          >
            <Svg
              width={scaledWidth}
              height={scaledHeight}
              viewBox={`0 0 ${layout.width} ${layout.height}`}
            >
              {/* Edges */}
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

              {/* Nodes */}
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
          </View>
        </ScrollView>
      </ScrollView>

      {/* Symbol Legend */}
      <View style={styles.legend}>
        <Text style={[Typography.caption, { color: colors.textMuted }]}>
          Oval: Start/Stop • Parallelogram: Input/Output • Rectangle: Process •
          Diamond: Decision
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  zoomGroup: {
    flexDirection: 'row',
    gap: 6,
  },
  toolBtn: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolText: {
    fontSize: 12,
    fontWeight: '700',
  },
  exportGroup: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  exportBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radius.sm,
    borderWidth: 1,
  },
  exportText: {
    fontSize: 12,
    fontWeight: '700',
  },
  canvasScroll: {
    maxHeight: 460,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  legend: {
    alignItems: 'center',
  },
});
