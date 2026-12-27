import Svg, { ClipPath, Defs, G, Path, Rect } from 'react-native-svg';
import { colors } from '@/lib/theme';

/** `onBlue` swaps the tile to white, since the blue one would vanish on a blue background. */
export function Logo({ size = 72, onBlue }: { size?: number; onBlue?: boolean }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100" accessibilityLabel="Presenza">
      <Defs>
        <ClipPath id="tile">
          <Rect width="100" height="100" rx="24" />
        </ClipPath>
      </Defs>
      <G clipPath="url(#tile)">
        <Rect width="100" height="100" fill={onBlue ? colors.paper : colors.blue} />
        <Path d="M100 0 V100 H38 Z" fill={colors.green} />
      </G>
      <Path
        d="M36 78 V24 H54 A17 17 0 0 1 54 58 H36"
        fill="none"
        stroke={onBlue ? colors.blueDeep : colors.paper}
        strokeWidth="13"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function CheckMark({ size = 140 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Path d="M50 5 A45 45 0 1 1 49.9 5 Z" fill={colors.paper} />
      <Path
        d="M29 52 L44 68 L73 32"
        fill="none"
        stroke={colors.greenDark}
        strokeWidth="11"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
