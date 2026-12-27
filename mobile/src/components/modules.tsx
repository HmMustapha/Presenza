import { StyleSheet, View } from 'react-native';
import { Icon } from '@/components/icons';
import { colors } from '@/lib/theme';

export type ModuleState = 'present' | 'absent' | 'waiting' | 'open';

/**
 * One square of a QR code standing for one attendance: filled when present, hollow otherwise.
 * A session in progress looks like the corner marker of a QR code.
 */
export function Module({
  state,
  size = 16,
  check,
}: {
  state: ModuleState;
  size?: number;
  /** Draws a check mark when present, where the square works as a checkbox. */
  check?: boolean;
}) {
  const border =
    state === 'present'
      ? colors.green
      : state === 'absent'
        ? colors.red
        : state === 'open'
          ? colors.blue
          : colors.edge;
  return (
    <View
      style={[
        styles.module,
        {
          width: size,
          height: size,
          borderRadius: size * 0.22,
          borderColor: border,
          backgroundColor: state === 'present' ? colors.green : colors.paper,
        },
      ]}
    >
      {check && state === 'present' && <Icon name="check" color={colors.ink} size={size * 0.7} />}
      {state === 'open' && (
        <View
          style={{
            width: size * 0.4,
            height: size * 0.4,
            borderRadius: size * 0.1,
            backgroundColor: colors.blue,
          }}
        />
      )}
    </View>
  );
}

/** The text beside it gives the same information, so it is hidden from screen readers. */
export function ModuleGrid({ states, size }: { states: ModuleState[]; size?: number }) {
  return (
    <View style={styles.grid} aria-hidden>
      {states.map((s, i) => (
        <Module key={i} state={s} size={size} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  module: { borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
});
