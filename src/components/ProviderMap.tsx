import { useState } from 'react';
import { Pressable, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';

import { Text } from './Text';

import { AREA_COORDS, providerCoords, type Coords } from '@/lib/geo';
import type { Provider } from '@/lib/types';
import { colors, fonts, radius } from '@/theme/tokens';

const M_PER_DEG_LAT = 110540;
const M_PER_DEG_LNG = 111320;

/**
 * Providers as pins around the user, drawn to scale. Works on phones and the web without a maps key:
 * the user sits in the centre, rings mark half and full radius, and Lagos areas are labelled for orientation.
 */
export function ProviderMap({
  providers,
  origin,
  radiusKm,
  selectedId,
  onSelect,
}: {
  providers: Provider[];
  origin: Coords;
  radiusKm: number;
  selectedId?: string | null;
  onSelect: (p: Provider) => void;
}) {
  const [size, setSize] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setSize(Math.min(e.nativeEvent.layout.width, 520));
  const half = size / 2;
  const scale = half / (radiusKm * 1000) * 0.92;
  const project = (c: Coords) => ({
    x: half + (c.lng - origin.lng) * Math.cos((origin.lat * Math.PI) / 180) * M_PER_DEG_LNG * scale,
    y: half - (c.lat - origin.lat) * M_PER_DEG_LAT * scale,
  });
  const inside = (pt: { x: number; y: number }) => pt.x > 8 && pt.x < size - 8 && pt.y > 8 && pt.y < size - 8;

  const areas = Object.entries(AREA_COORDS)
    .map(([name, c]) => ({ name: name.replace(', Lagos', ''), ...project(c) }))
    .filter(inside)
    .filter((a) => Math.hypot(a.x - half, a.y - half) > 24);
  const pins = providers
    .map((p) => ({ p, ...project(providerCoords(p)) }))
    .filter(inside);
  const sel = pins.find((x) => x.p.id === selectedId);

  return (
    <View
      onLayout={onLayout}
      accessibilityLabel={`Map of ${pins.length} providers within ${radiusKm} km`}
      style={{ width: '100%', aspectRatio: 1, maxWidth: 520, alignSelf: 'center', borderRadius: radius[24], overflow: 'hidden' }}>
      {size > 0 ? (
        <Svg width={size} height={size}>
          <Rect x={0} y={0} width={size} height={size} fill={colors.greenLight} />
          {[0.25, 0.5, 0.75].map((f) => (
            <G key={f}>
              <Line x1={size * f} y1={0} x2={size * f} y2={size} stroke={colors.white} strokeWidth={1} />
              <Line x1={0} y1={size * f} x2={size} y2={size * f} stroke={colors.white} strokeWidth={1} />
            </G>
          ))}
          <Circle cx={half} cy={half} r={(radiusKm * 1000 * scale) / 2} stroke={colors.green} strokeOpacity={0.25} strokeDasharray="4 4" fill="none" />
          <Circle cx={half} cy={half} r={radiusKm * 1000 * scale} stroke={colors.green} strokeOpacity={0.35} fill="none" />
          <SvgText x={half + 4} y={half - (radiusKm * 1000 * scale) / 2 - 4} fontSize={10} fill={colors.muted} fontFamily={fonts.body}>
            {radiusKm / 2} km
          </SvgText>
          {areas.map((a) => (
            <SvgText key={a.name} x={a.x} y={a.y} fontSize={11} fill={colors.muted} fontFamily={fonts.semibold} textAnchor="middle" opacity={0.8}>
              {a.name}
            </SvgText>
          ))}
          <Circle cx={half} cy={half} r={14} fill={colors.ink} opacity={0.12} />
          <Circle cx={half} cy={half} r={7} fill={colors.ink} stroke={colors.white} strokeWidth={3} />
        </Svg>
      ) : null}
      {sel ? (
        <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, top: sel.y - 40, alignItems: 'center', transform: [{ translateX: sel.x - half }] }}>
          <View style={{ backgroundColor: colors.white, borderRadius: 8, paddingHorizontal: 8, paddingVertical: 2 }}>
            <Text variant="caption">{sel.p.business_name}</Text>
          </View>
        </View>
      ) : null}
      {pins.map(({ p, x, y }) => {
        const isSel = p.id === selectedId;
        const urgent = p.takes_urgent && p.available_now && !p.on_break;
        const r = isSel ? 13 : 10;
        return (
          <Pressable
            key={p.id}
            accessibilityRole="button"
            accessibilityLabel={`${p.business_name}, ${p.categories?.name ?? ''}`}
            onPress={() => onSelect(p)}
            hitSlop={12}
            style={{
              position: 'absolute',
              left: x - r - 3,
              top: y - r - 3,
              width: (r + 3) * 2,
              height: (r + 3) * 2,
              borderRadius: r + 3,
              borderWidth: 3,
              borderColor: colors.white,
              backgroundColor: isSel ? colors.yellow : urgent ? colors.red : colors.green,
              zIndex: isSel ? 2 : 1,
            }}
          />
        );
      })}
    </View>
  );
}
