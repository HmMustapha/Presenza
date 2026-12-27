import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/icons';
import { colors, fonts } from '@/lib/theme';

type Variant = 'display' | 'title' | 'body' | 'strong' | 'small';

export function Txt({
  variant = 'body',
  color,
  center,
  style,
  ...props
}: TextProps & { variant?: Variant; color?: string; center?: boolean }) {
  return (
    <Text
      accessibilityRole={variant === 'title' || variant === 'display' ? 'header' : undefined}
      {...props}
      style={[text[variant], color ? { color } : null, center && { textAlign: 'center' }, style]}
    />
  );
}

export function Screen({
  children,
  onRefresh,
  hero,
}: {
  children: ReactNode;
  onRefresh?: () => Promise<void>;
  /** Shown on blue across the full width, continuing the header. */
  hero?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await onRefresh?.();
    setRefreshing(false);
  };
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.ground }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 32 }}
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} /> : undefined
        }
      >
        {hero && (
          <View style={styles.hero}>
            <View style={styles.heroInner}>{hero}</View>
          </View>
        )}
        <View style={styles.screen}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const KINDS = {
  primary: { background: colors.green, pressed: '#38A66C', text: colors.ink },
  secondary: { background: colors.wash, pressed: '#C6D9EE', text: colors.blueDeep },
  danger: { background: colors.redWash, pressed: '#F5D0CB', text: colors.red },
  onBlue: { background: colors.blueDeep, pressed: '#0D3A6C', text: colors.paper },
};

export function Button({
  label,
  onPress,
  kind = 'primary',
  small,
  icon,
  accessibilityLabel,
}: {
  label: string;
  onPress: () => unknown;
  kind?: keyof typeof KINDS;
  small?: boolean;
  icon?: IconName;
  accessibilityLabel?: string;
}) {
  const [busy, setBusy] = useState(false);
  // Blocks a second tap until the first one has finished.
  const press = async () => {
    setBusy(true);
    try {
      await onPress();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={press}
      hitSlop={small ? 6 : 0}
      style={({ pressed }) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: pressed ? KINDS[kind].pressed : KINDS[kind].background },
        busy && { opacity: 0.6 },
      ]}
    >
      {icon && <Icon name={icon} color={KINDS[kind].text} size={small ? 16 : 22} />}
      <Txt
        variant="strong"
        center
        color={KINDS[kind].text}
        style={small ? { fontSize: 14, lineHeight: 20 } : { fontSize: 17, flexShrink: 1 }}
      >
        {label}
      </Txt>
    </Pressable>
  );
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="strong">{label}</Txt>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.inkSoft}
        {...props}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={[
          styles.input,
          focused && { borderColor: colors.blue, borderWidth: 2, paddingHorizontal: 13.5 },
        ]}
      />
    </View>
  );
}

export function Choice<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View style={styles.choice} accessibilityRole="radiogroup">
      {options.map((o) => {
        const selected = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(o.value)}
            style={[styles.choiceItem, selected && { backgroundColor: colors.blue }]}
          >
            <Txt variant="strong" center color={selected ? colors.paper : colors.blueDeep}>
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  if (!onPress) return <View style={styles.card}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && { backgroundColor: colors.wash }]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1, gap: 6 }}>{children}</View>
        <Icon name="forward" color={colors.edge} />
      </View>
    </Pressable>
  );
}

/** One white surface holding rows; put `first` on the first row to leave out its divider. */
export function List({ children }: { children: ReactNode }) {
  return <View style={styles.list}>{children}</View>;
}

export function Row({ children, first }: { children: ReactNode; first?: boolean }) {
  return <View style={[styles.row, first && { borderTopWidth: 0 }]}>{children}</View>;
}

export function Pill({ children }: { children: string }) {
  return (
    <View style={styles.pill}>
      <Txt variant="small" color={colors.greenDark} style={{ fontFamily: fonts.semibold }}>
        {children}
      </Txt>
    </View>
  );
}

export function Banner({ tone = 'error', children }: { tone?: 'error' | 'info'; children: string }) {
  const error = tone === 'error';
  return (
    <View
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: error ? colors.redWash : colors.wash }]}
    >
      <Txt color={error ? colors.red : colors.ink}>{children}</Txt>
    </View>
  );
}

/** What to show while a screen has no data yet: a spinner, or the error with a way to retry. */
export function Pending({ error, retry }: { error: string | null; retry: () => Promise<void> }) {
  return (
    <View style={styles.pending}>
      {error ? (
        <>
          <Txt center>{error}</Txt>
          <Button label="Réessayer" kind="secondary" onPress={retry} />
        </>
      ) : (
        <ActivityIndicator size="large" color={colors.blue} accessibilityLabel="Chargement" />
      )}
    </View>
  );
}

const text = StyleSheet.create({
  display: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 42, color: colors.ink },
  title: { fontFamily: fonts.bold, fontSize: 20, lineHeight: 28, color: colors.ink },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 24, color: colors.ink },
  strong: { fontFamily: fonts.semibold, fontSize: 16, lineHeight: 24, color: colors.ink },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.inkSoft },
});

const styles = StyleSheet.create({
  screen: { width: '100%', alignSelf: 'center', maxWidth: 660, padding: 20, gap: 16, flexGrow: 1 },
  hero: { backgroundColor: colors.blue },
  heroInner: {
    width: '100%',
    maxWidth: 660,
    alignSelf: 'center',
    padding: 20,
    paddingTop: 12,
    paddingBottom: 24,
    gap: 16,
  },
  button: {
    minHeight: 54,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 14,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonSmall: { minHeight: 40, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10 },
  input: {
    minHeight: 52,
    borderWidth: 1.5,
    borderColor: colors.edge,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.ink,
    backgroundColor: colors.paper,
  },
  choice: {
    flexDirection: 'row',
    backgroundColor: colors.wash,
    borderRadius: 14,
    padding: 4,
  },
  choiceItem: { flex: 1, minHeight: 44, borderRadius: 10, justifyContent: 'center' },
  card: { backgroundColor: colors.paper, borderRadius: 18, padding: 18, gap: 12 },
  list: { backgroundColor: colors.paper, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 4 },
  pill: {
    alignSelf: 'flex-start',
    backgroundColor: colors.greenWash,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  banner: { borderRadius: 12, padding: 14 },
  pending: { flex: 1, justifyContent: 'center', gap: 20, padding: 32, backgroundColor: colors.ground },
});
