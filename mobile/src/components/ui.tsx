import { useState, type ComponentRef, type ReactNode, type Ref } from 'react';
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
  useWindowDimensions,
  type AccessibilityRole,
  type AccessibilityState,
  type TextInputProps,
  type TextProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/icons';
import { colors, fonts } from '@/lib/theme';

/** Wide enough for two columns: a computer, or a tablet held sideways. */
export const useWide = () => useWindowDimensions().width >= 900;

/** Browsers also report the mouse being over an element, which React Native's types leave out. */
const isHovered = (state: object) => (state as { hovered?: boolean }).hovered === true;

/** Runs an action and blocks a second tap until the first one has finished. */
function useBusy(action?: () => unknown) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      await action?.();
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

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
  footer,
  wide,
}: {
  children: ReactNode;
  onRefresh?: () => Promise<void>;
  /** Shown on blue across the full width, continuing the header. */
  hero?: ReactNode;
  /** The main action, kept under the thumb while the content scrolls. */
  footer?: ReactNode;
  /** Leaves room for two columns. */
  wide?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await onRefresh?.();
    setRefreshing(false);
  };
  const width = wide && styles.wide;
  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.ground }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, paddingBottom: footer ? 12 : insets.bottom + 32 }}
        refreshControl={
          onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={refresh} /> : undefined
        }
      >
        {hero && (
          <View style={styles.hero}>
            <View style={[styles.heroInner, width]}>{hero}</View>
          </View>
        )}
        <View style={[styles.screen, width]}>{children}</View>
      </ScrollView>
      {footer && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.footerInner}>{footer}</View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

/** Side by side when there is room, one under the other on a phone. */
export function Columns({ children }: { children: ReactNode[] }) {
  const wide = useWide();
  return (
    <View style={wide ? styles.columns : { gap: 28 }}>
      {children.map((child, i) => (
        <View key={i} style={wide && { flex: 1 }}>
          {child}
        </View>
      ))}
    </View>
  );
}

/** A heading with the action that adds to what is listed under it. */
export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.sectionHead}>
        <Txt variant="title" style={{ flexShrink: 1 }}>
          {title}
        </Txt>
        {action}
      </View>
      {children}
    </View>
  );
}

const KINDS = {
  primary: { background: colors.green, pressed: '#38A66C', text: colors.ink },
  secondary: { background: colors.wash, pressed: '#C6D9EE', text: colors.blueDeep },
  danger: { background: colors.redWash, pressed: '#F5D0CB', text: colors.red },
  onBlue: { background: colors.blueDeep, pressed: '#0D3A6C', text: colors.paper },
  /** For an action repeated on every row, where a filled button would shout. */
  quiet: { background: 'transparent', pressed: colors.wash, text: colors.blueDeep },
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
  const { busy, run } = useBusy(onPress);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ busy, disabled: busy }}
      disabled={busy}
      onPress={run}
      style={(state) => [
        styles.button,
        small && styles.buttonSmall,
        { backgroundColor: state.pressed || isHovered(state) ? KINDS[kind].pressed : KINDS[kind].background },
        busy && { opacity: 0.6 },
      ]}
    >
      {icon && <Icon name={icon} color={KINDS[kind].text} size={small ? 18 : 22} />}
      <Txt
        variant="strong"
        center
        color={KINDS[kind].text}
        style={small ? { fontSize: 15, lineHeight: 20 } : { fontSize: 17, flexShrink: 1 }}
      >
        {label}
      </Txt>
    </Pressable>
  );
}

export function Field({
  label,
  hint,
  secureTextEntry,
  style,
  ...props
}: TextInputProps & { label: string; hint?: string; ref?: Ref<ComponentRef<typeof TextInput>> }) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="strong">{label}</Txt>
      <View style={[styles.input, focused && styles.inputFocused]}>
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={hint}
          placeholderTextColor={colors.inkSoft}
          {...props}
          secureTextEntry={secureTextEntry && !visible}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.inputText, style]}
        />
        {secureTextEntry && (
          <Button
            small
            kind="quiet"
            label={visible ? 'Masquer' : 'Afficher'}
            accessibilityLabel={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            onPress={() => setVisible(!visible)}
          />
        )}
      </View>
      {hint && <Txt variant="small">{hint}</Txt>}
    </View>
  );
}

/** A `count` turns the options into a summary that also filters the list below. */
export function Choice<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; count?: number }[];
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
            accessibilityLabel={o.count === undefined ? o.label : `${o.label} : ${o.count}`}
            accessibilityState={{ checked: selected }}
            onPress={() => onChange(o.value)}
            style={(state) => [
              styles.choiceItem,
              isHovered(state) && { backgroundColor: KINDS.secondary.pressed },
              selected && { backgroundColor: colors.blue },
            ]}
          >
            {o.count !== undefined && (
              <Txt variant="title" center color={selected ? colors.paper : colors.ink}>
                {o.count}
              </Txt>
            )}
            <Txt
              variant="strong"
              center
              color={selected ? colors.paper : colors.blueDeep}
              style={{ fontSize: 15, lineHeight: 20 }}
            >
              {o.label}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

/** One white surface holding rows; put `first` on the first row to leave out its divider. */
export function List({ children }: { children: ReactNode }) {
  return <View style={styles.list}>{children}</View>;
}

/** With `onPress` the whole row is the target, and `role` says what tapping it does. */
export function Row({
  children,
  first,
  onPress,
  role = 'button',
  accessibilityLabel,
  accessibilityState,
}: {
  children: ReactNode;
  first?: boolean;
  onPress?: () => unknown;
  role?: AccessibilityRole;
  accessibilityLabel?: string;
  accessibilityState?: AccessibilityState;
}) {
  const { busy, run } = useBusy(onPress);
  const base = [styles.row, first && { borderTopWidth: 0 }];
  if (!onPress) return <View style={base}>{children}</View>;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ ...accessibilityState, busy }}
      disabled={busy}
      onPress={run}
      style={(state) => [
        ...base,
        isHovered(state) && { backgroundColor: colors.ground },
        state.pressed && { backgroundColor: colors.wash },
        busy && { opacity: 0.5 },
      ]}
    >
      {children}
      {role === 'button' && <Icon name="forward" color={colors.edge} />}
    </Pressable>
  );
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
  wide: { maxWidth: 1080 },
  footer: { backgroundColor: colors.paper, borderTopWidth: 1, borderColor: colors.line, paddingTop: 12 },
  footerInner: { width: '100%', maxWidth: 660, alignSelf: 'center', paddingHorizontal: 20 },
  columns: { flexDirection: 'row', gap: 32, alignItems: 'flex-start' },
  sectionHead: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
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
  buttonSmall: { minHeight: 44, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 10 },
  input: {
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    // The border keeps its width on focus, so nothing moves.
    borderWidth: 2,
    borderColor: colors.edge,
    borderRadius: 12,
    paddingRight: 4,
    backgroundColor: colors.paper,
  },
  inputFocused: { borderColor: colors.blue, boxShadow: `0 0 0 3px ${colors.wash}` },
  inputText: {
    flex: 1,
    // Without it, a browser gives the field its default width and pushes the button out.
    minWidth: 0,
    minHeight: 50,
    paddingHorizontal: 14,
    fontFamily: fonts.regular,
    fontSize: 16,
    color: colors.ink,
    ...(Platform.OS === 'web' && { outlineWidth: 0 }),
  },
  choice: {
    flexDirection: 'row',
    backgroundColor: colors.wash,
    borderRadius: 14,
    padding: 4,
  },
  choiceItem: { flex: 1, minHeight: 46, paddingVertical: 6, borderRadius: 10, justifyContent: 'center' },
  card: { backgroundColor: colors.paper, borderRadius: 18, padding: 18, gap: 12 },
  list: { backgroundColor: colors.paper, borderRadius: 18, overflow: 'hidden' },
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
    gap: 14,
    minHeight: 64,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  banner: { borderRadius: 12, padding: 14 },
  pending: { flex: 1, justifyContent: 'center', gap: 20, padding: 32, backgroundColor: colors.ground },
});
