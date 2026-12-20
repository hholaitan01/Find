import makeQr from 'qrcode-generator';
import { useMemo } from 'react';
import Svg, { Path, Rect } from 'react-native-svg';

import { colors } from '@/theme/tokens';

/** A QR code drawn with SVG, so it works offline and prints sharp. */
export function QrCode({ value, size = 220 }: { value: string; size?: number }) {
  const { count, path } = useMemo(() => {
    const qr = makeQr(0, 'M');
    qr.addData(value);
    qr.make();
    const n = qr.getModuleCount();
    let d = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + 4},${r + 4}h1v1h-1z`;
    return { count: n + 8, path: d };
  }, [value]);
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${count} ${count}`} accessibilityLabel={`QR code for ${value}`}>
      <Rect width={count} height={count} fill={colors.white} />
      <Path d={path} fill={colors.ink} />
    </Svg>
  );
}
