import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';
import { useAppStore } from '../store/useAppStore';

export interface ChartPoint {
  label: string;
  value: number;
  sublabel?: string;
}

interface MiniChartProps {
  data: ChartPoint[];
  unit?: string;
  height?: number;
  emptyText?: string;
}

export const MiniChart: React.FC<MiniChartProps> = ({
  data,
  unit = '',
  height = 180,
  emptyText = 'Log at least 2 sessions to plot your trend.',
}) => {
  const { theme } = useAppStore();
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [chartWidth, setChartWidth] = useState<number>(320);

  if (data.length < 2) {
    return (
      <View
        style={[
          styles.emptyBox,
          { height, backgroundColor: theme.bgSubtle, borderColor: theme.border },
        ]}
      >
        <Text style={[styles.emptyText, { color: theme.textDim }]}>{emptyText}</Text>
      </View>
    );
  }

  const width = Math.max(240, chartWidth);
  const padLeft = 40;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const values = data.map((d) => d.value);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const span = rawMax - rawMin || Math.max(1, rawMax * 0.1);
  const minVal = Math.max(0, rawMin - span * 0.15);
  const maxVal = rawMax + span * 0.15;

  const points = data.map((d, i) => {
    const x = padLeft + (i / (data.length - 1)) * innerW;
    const y = padTop + innerH - ((d.value - minVal) / (maxVal - minVal || 1)) * innerH;
    return { ...d, x, y };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(
    padTop + innerH
  ).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + innerH).toFixed(1)} Z`;

  const gridLines = [0, 0.5, 1].map((t) => {
    const val = minVal + (maxVal - minVal) * (1 - t);
    const y = padTop + innerH * t;
    return { y, label: String(Math.round(val * 10) / 10) };
  });

  const activeIdx =
    selectedIdx !== null && selectedIdx < points.length ? selectedIdx : points.length - 1;
  const activePoint = points[activeIdx];

  return (
    <View
      onLayout={(e) => {
        const w = Math.floor(e.nativeEvent.layout.width);
        if (w > 0 && Math.abs(w - chartWidth) > 4) setChartWidth(w);
      }}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.bigValue, { color: theme.text }]}>
          {Math.round(activePoint.value * 10) / 10}
          {unit ? ` ${unit}` : ''}
        </Text>
        <Text style={[styles.subInfo, { color: theme.textMuted }]}>
          {activePoint.label}
          {activePoint.sublabel ? ` · ${activePoint.sublabel}` : ''}
        </Text>
      </View>

      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="monoGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={theme.accent} stopOpacity="0.22" />
            <Stop offset="100%" stopColor={theme.accent} stopOpacity="0" />
          </LinearGradient>
        </Defs>

        {gridLines.map((g, i) => (
          <React.Fragment key={i}>
            <Line
              x1={padLeft}
              y1={g.y}
              x2={width - padRight}
              y2={g.y}
              stroke={theme.border}
              strokeDasharray="3,4"
              strokeWidth={1}
            />
            <SvgText
              x={padLeft - 6}
              y={g.y + 3.5}
              textAnchor="end"
              fontSize="10"
              fill={theme.textDim}
            >
              {g.label}
            </SvgText>
          </React.Fragment>
        ))}

        <Path d={areaPath} fill="url(#monoGrad)" />
        <Path
          d={linePath}
          fill="none"
          stroke={theme.accent}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {points.map((p, idx) => {
          const isSelected = idx === activeIdx;
          return (
            <Circle
              key={idx}
              cx={p.x}
              cy={p.y}
              r={isSelected ? 5 : 3}
              fill={isSelected ? theme.accent : theme.bgCard}
              stroke={theme.accent}
              strokeWidth={2}
              onPress={() => setSelectedIdx(idx)}
            />
          );
        })}

        {[0, Math.floor((points.length - 1) / 2), points.length - 1]
          .filter((v, i, a) => a.indexOf(v) === i)
          .map((idx) => (
            <SvgText
              key={idx}
              x={points[idx].x}
              y={height - 6}
              textAnchor={idx === 0 ? 'start' : idx === points.length - 1 ? 'end' : 'middle'}
              fontSize="10"
              fill={theme.textDim}
            >
              {points[idx].label}
            </SvgText>
          ))}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  emptyBox: {
    borderWidth: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  emptyText: {
    fontSize: 13,
    textAlign: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  bigValue: {
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  subInfo: {
    fontSize: 12,
  },
});
