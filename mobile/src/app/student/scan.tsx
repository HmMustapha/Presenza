import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Haptics from 'expo-haptics';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, Linking, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckMark } from '@/components/logo';
import { Button, Card, Pending, Screen, Txt } from '@/components/ui';
import { api, ApiError, errorMessage, type ScanResult } from '@/lib/api';
import { formatTime } from '@/lib/format';
import { colors } from '@/lib/theme';

type State =
  | { step: 'scanning' }
  | { step: 'sending' }
  | { step: 'done'; result: ScanResult }
  | { step: 'failed'; message: string; notEnrolled: boolean };

export default function Scan() {
  const router = useRouter();
  const [permission, requestPermission] = useCameraPermissions();
  const [state, setState] = useState<State>({ step: 'scanning' });
  // The camera reports the same code many times per second, faster than state updates.
  const locked = useRef(false);

  const onScanned = async (qr: string) => {
    if (locked.current) return;
    locked.current = true;
    setState({ step: 'sending' });
    try {
      const result = await api<ScanResult>('POST', '/attendance/scan', { qr });
      setState({ step: 'done', result });
      announce(`${result.alreadyMarked ? 'Déjà enregistré' : 'Présence validée'}, ${result.course}`);
      vibrate(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setState({
        step: 'failed',
        message: errorMessage(e),
        notEnrolled: e instanceof ApiError && e.code === 'not_enrolled',
      });
      announce(`Présence non enregistrée. ${errorMessage(e)}`);
      vibrate(Haptics.NotificationFeedbackType.Error);
    }
  };
  const retry = () => {
    locked.current = false;
    setState({ step: 'scanning' });
  };

  if (state.step === 'done') {
    const { course, markedAt, alreadyMarked } = state.result;
    return (
      <Success
        action={<Button label="Terminer" kind="onBlue" onPress={() => router.dismissTo('/student')} />}
      >
        <Stamp />
        <Txt variant="display" center>
          {alreadyMarked ? 'Déjà enregistré' : 'Présence validée !'}
        </Txt>
        <Txt center>
          {course}, à {formatTime(markedAt)}
        </Txt>
      </Success>
    );
  }
  if (state.step === 'failed') {
    return (
      <Result>
        <Txt variant="title" center>
          Présence non enregistrée
        </Txt>
        <Txt center>{state.message}</Txt>
        {state.notEnrolled && (
          <Button
            icon="plus"
            label="Rejoindre le cours"
            onPress={() => router.dismissTo({ pathname: '/student', params: { join: '1' } })}
          />
        )}
        <Button
          label="Scanner à nouveau"
          kind={state.notEnrolled ? 'secondary' : 'primary'}
          onPress={retry}
        />
      </Result>
    );
  }

  if (!permission) return <Pending error={null} retry={async () => {}} />;
  if (!permission.granted) {
    return (
      <Result>
        <Txt variant="title" center>
          Autorisez la caméra
        </Txt>
        <Txt center>Presenza en a besoin pour lire le QR code affiché par votre enseignant.</Txt>
        {permission.canAskAgain ? (
          <Button label="Autoriser la caméra" onPress={requestPermission} />
        ) : (
          <Button label="Ouvrir les réglages" onPress={() => Linking.openSettings()} />
        )}
      </Result>
    );
  }

  return (
    <View style={styles.camera}>
      {state.step === 'scanning' && (
        <CameraView
          style={StyleSheet.absoluteFill}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
          onBarcodeScanned={({ data }) => void onScanned(data)}
        />
      )}
      <View style={styles.overlay} pointerEvents="none">
        <View style={styles.frame}>
          <View
            style={[
              styles.corner,
              { top: 0, left: 0, borderTopWidth: 7, borderLeftWidth: 7, borderTopLeftRadius: 28 },
            ]}
          />
          <View
            style={[
              styles.corner,
              { top: 0, right: 0, borderTopWidth: 7, borderRightWidth: 7, borderTopRightRadius: 28 },
            ]}
          />
          <View
            style={[
              styles.corner,
              { bottom: 0, left: 0, borderBottomWidth: 7, borderLeftWidth: 7, borderBottomLeftRadius: 28 },
            ]}
          />
          <View
            style={[
              styles.corner,
              { bottom: 0, right: 0, borderBottomWidth: 7, borderRightWidth: 7, borderBottomRightRadius: 28 },
            ]}
          />
          {state.step === 'sending' && <ActivityIndicator size="large" color="#fff" />}
        </View>
        <View style={styles.hint}>
          <Txt center color="#fff">
            {state.step === 'sending' ? 'Vérification…' : 'Placez le QR code dans le cadre'}
          </Txt>
        </View>
      </View>
    </View>
  );
}

function vibrate(type: Haptics.NotificationFeedbackType) {
  if (process.env.EXPO_OS !== 'web') void Haptics.notificationAsync(type).catch(() => {});
}

/** Someone who cannot see the screen turn green has to hear it. In a browser, `role="alert"` does it. */
function announce(message: string) {
  if (process.env.EXPO_OS !== 'web') AccessibilityInfo.announceForAccessibility(message);
}

function Result({ children }: { children: React.ReactNode }) {
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: 'center' }} role="alert">
        <Card>{children}</Card>
      </View>
    </Screen>
  );
}

/** Fully green, so a professor can recognise it from across the room. */
function Success({ children, action }: { children: React.ReactNode; action: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.success, { paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.successBody} role="alert">
        {children}
      </View>
      <View style={styles.successAction}>{action}</View>
    </View>
  );
}

/** The check mark lands like a stamp, unless the person asked for less motion. */
function Stamp() {
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce || !mounted) return;
      scale.setValue(1.5);
      Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 120,
        useNativeDriver: process.env.EXPO_OS !== 'web',
      }).start();
    });
    return () => {
      mounted = false;
    };
  }, [scale]);
  return (
    <Animated.View style={{ transform: [{ scale }] }}>
      <CheckMark size={168} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  camera: { flex: 1, backgroundColor: '#000' },
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 24 },
  frame: {
    width: 260,
    height: 260,
    justifyContent: 'center',
  },
  corner: { position: 'absolute', width: 64, height: 64, borderColor: colors.green },
  hint: { backgroundColor: 'rgba(0,0,0,0.7)', borderRadius: 12, paddingHorizontal: 16, paddingVertical: 8 },
  success: {
    flex: 1,
    padding: 24,
    backgroundColor: colors.green,
  },
  successBody: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 18 },
  successAction: { width: '100%', maxWidth: 420, alignSelf: 'center' },
});
