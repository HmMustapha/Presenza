import Svg, { Path } from 'react-native-svg';

const PATHS = {
  scan: 'M3 8 V5 A2 2 0 0 1 5 3 H8 M16 3 H19 A2 2 0 0 1 21 5 V8 M21 16 V19 A2 2 0 0 1 19 21 H16 M8 21 H5 A2 2 0 0 1 3 19 V16 M8 8 H16 V16 H8 Z',
  back: 'M14.5 5 L7.5 12 L14.5 19',
  forward: 'M9.5 5 L16.5 12 L9.5 19',
  plus: 'M12 5 V19 M5 12 H19',
  share: 'M12 15 V4 M7.5 8 L12 3.5 L16.5 8 M5 13 V18 A2 2 0 0 0 7 20 H17 A2 2 0 0 0 19 18 V13',
  download: 'M12 4 V15 M7.5 11 L12 15.5 L16.5 11 M5 20 H19',
  check: 'M5 12.5 L10 17.5 L19 7',
  alert: 'M12 7.5 V13 M12 16.4 V16.5 M12 3 A9 9 0 1 1 12 21 A9 9 0 1 1 12 3 Z',
  play: 'M8 5 L18.5 12 L8 19 Z',
};

export type IconName = keyof typeof PATHS;

/** Always next to a text label, so screen readers can skip it. */
export function Icon({ name, color, size = 22 }: { name: IconName; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <Path
        d={PATHS[name]}
        fill="none"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
