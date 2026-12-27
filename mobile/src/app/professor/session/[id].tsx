import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Module, ModuleGrid } from '@/components/modules';
import { Banner, Button, List, Pending, Row, Screen, Txt } from '@/components/ui';
import { api, errorMessage, type SessionDetail, type SessionStudent } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { sessionCsv } from '@/lib/csv';
import { formatDateTime, formatDuration, formatTime } from '@/lib/format';
import { shareCsv } from '@/lib/share';
import { colors } from '@/lib/theme';
import { useApi } from '@/lib/use-api';

const POLL_MS = 3000;

export default function Session() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, reload } = useApi<SessionDetail>(`/sessions/${id}`, POLL_MS);
  const [actionError, setActionError] = useState<string | null>(null);
  const { width, height } = useWindowDimensions();
  if (!data) return <Pending error={error} retry={reload} />;

  const present = data.students.filter((s) => s.markedAt !== null).length;
  // Side by side on a computer or tablet, where the QR code is projected to the class.
  const wide = width >= 900 && data.open;
  const qrSize = wide ? Math.min(width * 0.5 - 120, height - 330, 640) : Math.min(width - 100, 380);

  const attempt = async (action: () => Promise<unknown>) => {
    setActionError(null);
    try {
      await action();
      await reload();
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };
  const close = async () => {
    const ok = await confirm(
      'Terminer la séance ?',
      'Les étudiants ne pourront plus scanner le QR code. Vous pourrez toujours corriger la liste.',
      'Terminer',
    );
    if (ok) await attempt(() => api('POST', `/sessions/${id}/close`));
  };
  const toggle = (s: SessionStudent) =>
    attempt(() => api('PUT', `/sessions/${id}/students/${s.id}`, { present: s.markedAt === null }));
  const exportCsv = () =>
    attempt(() =>
      shareCsv(
        `presences-${new Date(data.startedAt).toISOString().slice(0, 10)}-${data.id}.csv`,
        sessionCsv(data),
      ),
    );

  const stage = data.open && data.qr && (
    <View style={styles.stage}>
      <KeepAwake />
      <View accessible accessibilityLabel="QR code de présence de la séance" style={styles.qrBox}>
        <QRCode value={data.qr} size={Math.max(200, qrSize)} color={colors.ink} />
      </View>
      <Txt variant="display" center color={colors.paper} style={!wide && { fontSize: 26, lineHeight: 34 }}>
        Scannez le QR code !
      </Txt>
      <Remaining key={data.remainingMs} ms={data.remainingMs} />
      <Button label="Terminer la séance" kind="onBlue" onPress={close} />
    </View>
  );
  const absent = data.open ? 'waiting' : 'absent';
  const list = (
    <Screen hero={wide ? undefined : stage || undefined}>
      <Stack.Screen options={{ title: data.course }} />
      {(actionError ?? error) && <Banner>{(actionError ?? error)!}</Banner>}
      <Txt variant="display">
        {present} / {data.students.length} présents
      </Txt>
      <ModuleGrid size={28} states={data.students.map((s) => (s.markedAt ? 'present' : absent))} />
      {!data.open && <Txt>Séance du {formatDateTime(data.startedAt)}, terminée.</Txt>}
      {data.students.length === 0 && (
        <Txt>
          {data.open
            ? 'Aucun étudiant inscrit. Donnez-leur le code du cours pour qu’ils le rejoignent.'
            : 'Aucun étudiant n’était inscrit à ce cours.'}
        </Txt>
      )}
      {data.students.length > 0 && (
        <List>
          {data.students.map((s, i) => (
            <Row key={s.id} first={i === 0}>
              {width >= 420 && <Module state={s.markedAt ? 'present' : absent} size={20} />}
              <View style={{ flex: 1 }}>
                <Txt variant="strong">{s.name}</Txt>
                <Txt variant="small" color={s.markedAt ? colors.greenDark : undefined}>
                  {s.markedAt
                    ? `Présent à ${formatTime(s.markedAt)}${s.method === 'manual' ? ', ajouté à la main' : ''}`
                    : data.open
                      ? 'Pas encore scanné'
                      : 'Absent'}
                </Txt>
              </View>
              <Button
                small
                kind="secondary"
                label={s.markedAt ? 'Retirer' : 'Marquer présent'}
                accessibilityLabel={`${s.markedAt ? 'Retirer la présence de' : 'Marquer présent :'} ${s.name}`}
                onPress={() => toggle(s)}
              />
            </Row>
          ))}
        </List>
      )}
      {data.students.length > 0 && (
        <Button icon="download" label="Exporter la liste (CSV)" kind="secondary" onPress={exportCsv} />
      )}
    </Screen>
  );

  // On a wide screen the QR code stays in view while the list scrolls.
  if (!wide) return list;
  return (
    <View style={{ flex: 1, flexDirection: 'row' }}>
      <ScrollView style={styles.stageColumn} contentContainerStyle={styles.stageContent}>
        {stage}
      </ScrollView>
      <View style={{ flex: 1 }}>{list}</View>
    </View>
  );
}

/** Keeps the screen on, but only while the QR code is showing. */
function KeepAwake() {
  // A browser may refuse the lock, and releasing it would then throw.
  useKeepAwake(undefined, { suppressDeactivateWarnings: true });
  return null;
}

/** Counts down between two polls; each poll remounts it with the server's value. */
function Remaining({ ms }: { ms: number }) {
  const [left, setLeft] = useState(ms);
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => setLeft(ms - (Date.now() - start)), 500);
    return () => clearInterval(timer);
  }, [ms]);
  return (
    <Txt center color={colors.onBlueSoft}>
      Fin de l’appel dans {formatDuration(left)}
    </Txt>
  );
}

const styles = StyleSheet.create({
  stageColumn: { flex: 1, backgroundColor: colors.blue },
  stageContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  stage: { gap: 14 },
  qrBox: {
    alignSelf: 'center',
    padding: 20,
    borderRadius: 20,
    backgroundColor: '#fff',
  },
});
