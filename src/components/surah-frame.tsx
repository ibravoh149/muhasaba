import { useState } from 'react';
import { type LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

export type SurahFrameColors = {
  line: string;
  pattern: string;
  background: string;
  title: string;
};

const HEIGHT = 58;
const INSET = 4;
const TILE_W = 56;
const TILE_H = 48;

// One quarter of the arabesque tile; the other three quarters are mirrors of it.
// A vine arcs over a flower, so side-by-side tiles read as one running scroll.
const VINE = 'M0,24 C9,24 15,3 28,3';
const CUTOUTS = [
  'M28,24 C24,19.5 16,20 10,24 Z',
  'M28,24 C24.5,19 25,12 28,7.5 Z',
  'M23,19 C20,17.5 19,15 20,12.5 C22.5,14 23.8,16 23,19 Z',
  'M0,2.5 L20,2.5 C12,5 6,10 0,20 Z',
].join(' ');
// Half a bud; its mirror in the next tile completes it between two flowers.
const CORNER_LEAF = 'M0,5.5 C4.5,8 4.5,12 0,16.5 Z';

const MIRRORS = [
  undefined,
  `translate(${TILE_W},0) scale(-1,1)`,
  `translate(0,${TILE_H}) scale(1,-1)`,
  `translate(${TILE_W},${TILE_H}) scale(-1,-1)`,
];

function Panel({ x, width, height, colors }: Readonly<{ x: number; width: number; height: number; colors: SurahFrameColors }>) {
  const count = Math.max(1, Math.round(width / ((height * TILE_W) / TILE_H)));
  const tileWidth = width / count;
  return (
    <G>
      <Rect x={x} y={INSET} width={width} height={height} fill={colors.pattern} />
      {Array.from({ length: count }, (_, i) => (
        <G key={i} transform={`translate(${x + i * tileWidth},${INSET}) scale(${tileWidth / TILE_W},${height / TILE_H})`}>
          {MIRRORS.map((mirror) => (
            <G key={mirror ?? 'base'} transform={mirror}>
              <Path d={CUTOUTS} fill={colors.background} />
              <Path d={CORNER_LEAF} fill={colors.pattern} />
              <Path d={VINE} stroke={colors.background} strokeWidth={4.6} fill="none" />
              <Path d={VINE} stroke={colors.pattern} strokeWidth={1.7} fill="none" />
            </G>
          ))}
          <Circle cx={TILE_W / 2} cy={TILE_H / 2} r={2.2} fill={colors.pattern} />
        </G>
      ))}
    </G>
  );
}

/** The centre panel: flush with the frame, with a pointed brace at each end. */
function cartouche(left: number, right: number, top: number, bottom: number, point: number) {
  const cy = (top + bottom) / 2;
  const q = (bottom - top) / 4;
  return [
    `M${left},${top}`,
    `C${left - point * 0.55},${top} ${left - point * 0.35},${cy - q} ${left - point},${cy}`,
    `C${left - point * 0.35},${cy + q} ${left - point * 0.55},${bottom} ${left},${bottom}`,
    `L${right},${bottom}`,
    `C${right + point * 0.55},${bottom} ${right + point * 0.35},${cy + q} ${right + point},${cy}`,
    `C${right + point * 0.35},${cy - q} ${right + point * 0.55},${top} ${right},${top}`,
    'Z',
  ].join(' ');
}

export function SurahFrame({
  title,
  colors,
  calligraphyFont,
}: Readonly<{ title: string; colors: SurahFrameColors; calligraphyFont?: string }>) {
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));

  const innerHeight = HEIGHT - INSET * 2;
  const point = 16;
  const half = Math.min(width * 0.19, 120);
  const left = width / 2 - half;
  const right = width / 2 + half;
  // The panels run under the brace ends so the pattern meets the curve with no gap.
  const panelWidth = left - INSET;

  return (
    <View style={styles.root} onLayout={onLayout}>
      {width > 0 && (
        <Svg width={width} height={HEIGHT} style={StyleSheet.absoluteFill}>
          <Rect x={0.5} y={0.5} width={width - 1} height={HEIGHT - 1} fill={colors.background} stroke={colors.line} strokeWidth={1} />
          <Panel x={INSET} width={panelWidth} height={innerHeight} colors={colors} />
          <Panel x={right} width={panelWidth} height={innerHeight} colors={colors} />
          <Path d={cartouche(left, right, INSET, HEIGHT - INSET, point)} fill={colors.background} stroke={colors.line} strokeWidth={1} />
          <Rect x={INSET} y={INSET} width={width - INSET * 2} height={innerHeight} fill="none" stroke={colors.line} strokeWidth={1} />
        </Svg>
      )}
      <Text
        style={[
          styles.title,
          { color: colors.title },
          calligraphyFont ? [styles.calligraphy, { fontFamily: calligraphyFont }] : null,
        ]}
        numberOfLines={1}
      >
        {title}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    height: HEIGHT,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: 'AmiriQuran',
    fontSize: 24,
    lineHeight: 46,
    textAlign: 'center',
    writingDirection: 'rtl',
  },
  calligraphy: {
    fontSize: 30,
    lineHeight: 44,
    writingDirection: 'ltr',
  },
});
