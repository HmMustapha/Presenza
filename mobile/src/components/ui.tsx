import { useEffect, useId, useState, type ComponentRef, type ReactNode, type Ref } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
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
  const level = variant === 'display' ? 1 : variant === 'title' ? 2 : undefined;
  return (
    <Text
      accessibilityRole={level && 'header'}
      {...(Platform.OS === 'web' && level && { 'aria-level': level })}
      {...props}
      style={[text[variant], color ? { color } : null, center && { textAlign: 'center' }, style]}
    />
  );
}

export interface Problem {
  message: string;
  label: string;
  onPress: () => unknown;
}

/** An action that failed can only be acknowledged; data that failed to load can be asked for again. */
export function problemFrom(
  actionError: string | null,
  dismiss: () => void,
  loadError: string | null,
  reload: () => Promise<void>,
): Problem | null {
  if (actionError) return { message: actionError, label: 'Fermer', onPress: dismiss };
  if (loadError) return { message: loadError, label: 'Réessayer', onPress: reload };
  return null;
}

export function Screen({
  children,
  problem,
  onRefresh,
  hero,
  footer,
  wide,
}: {
  children: ReactNode;
  /** Pinned to the bottom, so it is seen however far the list has been scrolled. */
  problem?: Problem | null;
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
      {problem && (
        <View
          role="alert"
          accessibilityLiveRegion="assertive"
          style={[styles.problem, !footer && { paddingBottom: insets.bottom + 8 }]}
        >
          <View style={styles.problemInner}>
            <Icon name="alert" color={colors.red} />
            <Txt color={colors.red} style={{ flex: 1 }}>
              {problem.message}
            </Txt>
            <Button small kind="alert" label={problem.label} onPress={problem.onPress} />
          </View>
        </View>
      )}
      {footer && (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
          <View style={styles.footerInner}>{footer}</View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

/** Side by side when there is room, one under the other on a phone. */
export function Columns({
  children,
  gap = 28,
  split = true,
}: {
  children: ReactNode[];
  /** Between the two when they are stacked. */
  gap?: number;
  /** Off where the screen is wide but the space given to the columns is not. */
  split?: boolean;
}) {
  const wide = useWide() && split;
  return (
    <View style={wide ? styles.columns : { gap }}>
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
  /** On the red strip of a problem. */
  alert: { background: colors.paper, pressed: '#F5D0CB', text: colors.red },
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
      ]}
    >
      {/* Takes the place of the icon, so a button that has one keeps its width. */}
      {busy ? (
        <BusyMark color={KINDS[kind].text} size={small ? 18 : 22} reserve={icon !== undefined} />
      ) : (
        icon && <Icon name={icon} color={KINDS[kind].text} size={small ? 18 : 22} />
      )}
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

/** Without an icon to replace, it sits over the button's left padding and moves nothing. */
function BusyMark({ color, size, reserve }: { color: string; size: number; reserve: boolean }) {
  return (
    <View style={reserve ? { width: size, height: size } : styles.busyFloating} aria-hidden>
      <ActivityIndicator size="small" color={color} style={reserve && { width: size, height: size }} />
    </View>
  );
}

export function Field({
  label,
  hint,
  error,
  onClear,
  secureTextEntry,
  style,
  onBlur,
  ...props
}: TextInputProps & {
  label: string;
  hint?: string;
  /** Says how to fix this field; takes the place of the hint. */
  error?: string | null;
  /** Adds a button that empties the field, for a search. */
  onClear?: () => void;
  ref?: Ref<ComponentRef<typeof TextInput>>;
}) {
  const noteId = useId();
  const note = error || hint;
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <Txt variant="strong">{label}</Txt>
      <View style={[styles.input, error ? styles.inputInvalid : null, focused && styles.inputFocused]}>
        <TextInput
          accessibilityLabel={label}
          accessibilityHint={note}
          {...(Platform.OS === 'web' && {
            'aria-describedby': note ? noteId : undefined,
            'aria-invalid': !!error,
          })}
          placeholderTextColor={colors.inkSoft}
          {...props}
          secureTextEntry={secureTextEntry && !visible}
          onFocus={() => setFocused(true)}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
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
        {onClear && !!props.value && (
          <Button
            small
            kind="quiet"
            label="Effacer"
            accessibilityLabel="Effacer la recherche"
            onPress={onClear}
          />
        )}
      </View>
      {note && (
        <View nativeID={noteId} accessibilityLiveRegion="polite" style={styles.note}>
          {error ? <Icon name="alert" color={colors.red} size={18} /> : null}
          <Txt variant="small" color={error ? colors.red : undefined} style={{ flexShrink: 1 }}>
            {note}
          </Txt>
        </View>
      )}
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
              <Txt
                variant="title"
                accessibilityRole="none"
                center
                style={styles.figures}
                color={selected ? colors.paper : colors.ink}
              >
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
      role={error ? 'alert' : 'status'}
      accessibilityLiveRegion="polite"
      style={[styles.banner, { backgroundColor: error ? colors.redWash : colors.wash }]}
    >
      <Icon name={error ? 'alert' : 'check'} color={error ? colors.red : colors.blueDeep} />
      <Txt color={error ? colors.red : colors.ink} style={{ flex: 1 }}>
        {children}
      </Txt>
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

/** Stands in for a screen under a blue header until its data arrives, so nothing jumps when it does. */
export function Loading({ error, retry }: { error: string | null; retry: () => Promise<void> }) {
  const wide = useWide();
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let animation: Animated.CompositeAnimation | undefined;
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || !mounted) return;
      const to = (toValue: number) =>
        Animated.timing(pulse, { toValue, duration: 700, useNativeDriver: Platform.OS !== 'web' });
      animation = Animated.loop(Animated.sequence([to(0.45), to(1)]));
      animation.start();
    });
    return () => {
      mounted = false;
      animation?.stop();
    };
  }, [pulse]);

  if (error) return <Pending error={error} retry={retry} />;
  const width = wide && styles.wide;
  const cards = (
    <View style={{ gap: 16 }}>
      <View style={[styles.bone, { width: 140, height: 24 }]} />
      <View style={styles.boneCard} />
      <View style={styles.boneCard} />
    </View>
  );
  return (
    <View
      accessible
      accessibilityLabel="Chargement"
      accessibilityState={{ busy: true }}
      style={{ flex: 1, backgroundColor: colors.ground, overflow: 'hidden' }}
    >
      <View style={styles.hero}>
        <Animated.View style={[styles.heroInner, width, { opacity: pulse }]}>
          <View style={[styles.bone, styles.boneOnBlue, { width: 200, height: 34 }]} />
          <View style={[styles.bone, styles.boneOnBlue, { width: 150, height: 16 }]} />
        </Animated.View>
      </View>
      <Animated.View style={[styles.screen, width, { opacity: pulse }]}>
        <Columns>{wide ? [cards, cards] : [cards]}</Columns>
      </Animated.View>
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
  // Android asks for 48; an iPhone's header has room for 44.
  buttonSmall: {
    minHeight: Platform.OS === 'android' ? 48 : 44,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
  },
  busyFloating: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
    paddingLeft: 6,
  },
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
  inputInvalid: { borderColor: colors.red },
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
  choiceItem: { flex: 1, minHeight: 48, paddingVertical: 6, borderRadius: 10, justifyContent: 'center' },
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
  banner: { borderRadius: 12, padding: 14, flexDirection: 'row', gap: 10 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  /** Digits of equal width, so a changing number stays still. */
  figures: { fontVariant: ['tabular-nums'] },
  problem: {
    backgroundColor: colors.redWash,
    borderTopWidth: 2,
    borderColor: colors.red,
    paddingVertical: 8,
  },
  problemInner: {
    width: '100%',
    maxWidth: 660,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 20,
  },
  bone: { backgroundColor: colors.wash, borderRadius: 8 },
  boneOnBlue: { backgroundColor: colors.blueDeep },
  boneCard: { height: 120, borderRadius: 18, backgroundColor: colors.paper },
  pending: { flex: 1, justifyContent: 'center', gap: 20, padding: 32, backgroundColor: colors.ground },
});
