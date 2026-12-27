import { useKeepAwake } from 'expo-keep-awake';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { Module, ModuleGrid } from '@/components/modules';
import {
  Button,
  Choice,
  Columns,
  Field,
  List,
  Loading,
  Row,
  Screen,
  Txt,
  problemFrom,
  useWide,
} from '@/components/ui';
import { api, errorMessage, type SessionDetail, type SessionStudent } from '@/lib/api';
import { confirm } from '@/lib/confirm';
import { sessionCsv } from '@/lib/csv';
import { fold, formatDateTime, formatDuration, formatTime } from '@/lib/format';
import { shareCsv } from '@/lib/share';
import { colors } from '@/lib/theme';
import { useApi } from '@/lib/use-api';
import { useMore } from '@/lib/use-more';

const POLL_MS = 3000;
/** From this many students on, scrolling to a name is slower than typing it. */
const SEARCH_FROM = 8;

type Filter = 'all' | 'missing' | 'present';

export default function Session() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, error, reload } = useApi<SessionDetail>(`/sessions/${id}`, POLL_MS);
  const [actionError, setActionError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>('all');
  const [query, setQuery] = useState('');
  const { width, height } = useWindowDimensions();
  const wideScreen = useWide();
  // Always in alphabetical order: names that moved on each scan would slip away from the finger.
  const search = fold(query);
  const shown = (data?.students ?? []).filter(
    (s) =>
      (filter === 'all' || (filter === 'present') === (s.markedAt !== null)) &&
      fold(`${s.name} ${s.matricule}`).includes(search),
  );
  const { visible, hidden, showMore } = useMore(shown);
  if (!data) return <Loading error={error} retry={reload} />;

  const total = data.students.length;
  const present = data.students.filter((s) => s.markedAt !== null).length;
  // Side by side on a computer or tablet, where the QR code is projected to the class.
  const wide = wideScreen && data.open;
  const qrSize = wide ? Math.min(width * 0.5 - 120, height - 400, 640) : Math.min(width - 100, 380);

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
  const toggle = async (s: SessionStudent) => {
    // Marking them again would lose the time of the scan, so a stray tap must not remove it.
    if (s.method === 'qr') {
      const ok = await confirm(
        `Retirer la présence de ${s.name} ?`,
        `Cette personne a scanné le QR code à ${formatTime(s.markedAt!)}.`,
        'Retirer',
      );
      if (!ok) return;
    }
    await attempt(() => api('PUT', `/sessions/${id}/students/${s.id}`, { present: s.markedAt === null }));
  };
  const exportCsv = () =>
    attempt(() =>
      shareCsv(
        `presences-${new Date(data.startedAt).toISOString().slice(0, 10)}-${data.id}.csv`,
        sessionCsv(data),
      ),
    );

  const absent = data.open ? 'waiting' : 'absent';
  const tally = (
    <View style={{ gap: 12 }}>
      <Txt variant="display" center={data.open} color={colors.paper}>
        {present} / {total} présents
      </Txt>
      <View style={data.open && { alignSelf: 'center' }}>
        <ModuleGrid onBlue size={22} states={data.students.map((s) => (s.markedAt ? 'present' : absent))} />
      </View>
    </View>
  );
  const stage = data.open && data.qr && (
    <View style={styles.stage}>
      <KeepAwake />
      <View accessible accessibilityLabel="QR code de présence de la séance" style={styles.qrBox}>
        <QRCode value={data.qr} size={Math.max(200, qrSize)} color={colors.ink} />
      </View>
      <View>
        <Txt variant="title" center color={colors.paper} style={wide && { fontSize: 30, lineHeight: 40 }}>
          Scannez le QR code !
        </Txt>
        <Remaining key={data.remainingMs} ms={data.remainingMs} />
      </View>
      {total > 0 && tally}
      <Button label="Terminer la séance" kind="onBlue" onPress={close} />
    </View>
  );
  const summary = (
    <>
      <Txt color={colors.onBlueSoft}>Séance du {formatDateTime(data.startedAt)}, terminée</Txt>
      {total > 0 && tally}
    </>
  );

  const exportButton = (
    <Button
      icon="download"
      label="Exporter la liste (CSV)"
      kind={data.open ? 'secondary' : 'primary'}
      onPress={exportCsv}
    />
  );
  // While the session is open on a wide screen, the QR code takes the other half.
  const split = wideScreen && !data.open;
  const list = (
    <Screen
      hero={wide ? undefined : stage || summary}
      wide={split}
      problem={problemFrom(actionError, () => setActionError(null), error, reload)}
      footer={!data.open && !split && total > 0 && exportButton}
    >
      <Stack.Screen options={{ title: data.course }} />
      {total === 0 && (
        <Txt>
          {data.open
            ? 'Aucun étudiant inscrit. Donnez-leur le code du cours pour qu’ils le rejoignent.'
            : 'Aucun étudiant n’était inscrit à ce cours.'}
        </Txt>
      )}
      <Columns gap={16} split={split}>
        <View style={{ gap: 16 }}>
          {total > 0 && (
            <>
              <Choice
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'all', label: 'Inscrits', count: total },
                  { value: 'missing', label: data.open ? 'En attente' : 'Absents', count: total - present },
                  { value: 'present', label: 'Présents', count: present },
                ]}
              />
              {total >= SEARCH_FROM && (
                <Field
                  label="Rechercher un nom ou un matricule"
                  value={query}
                  onChangeText={setQuery}
                  onClear={() => setQuery('')}
                  autoCorrect={false}
                  returnKeyType="search"
                />
              )}
              <Txt variant="small">Touchez un nom pour corriger sa présence.</Txt>
              {shown.length === 0 && (
                <Txt>
                  {search
                    ? 'Aucun étudiant ne correspond.'
                    : filter === 'present'
                      ? 'Personne n’a encore été marqué présent.'
                      : 'Tout le monde est présent.'}
                </Txt>
              )}
              {split && exportButton}
            </>
          )}
        </View>
        <View style={{ gap: 16 }}>
          {shown.length > 0 && (
            <List>
              {visible.map((s, i) => (
                <Row
                  key={s.id}
                  first={i === 0}
                  role="checkbox"
                  accessibilityLabel={`${s.name}, ${s.matricule}`}
                  accessibilityState={{ checked: s.markedAt !== null }}
                  onPress={() => toggle(s)}
                >
                  <Module check state={s.markedAt ? 'present' : absent} size={30} />
                  <View style={{ flex: 1 }}>
                    <Txt variant="strong">{s.name}</Txt>
                    <Txt variant="small">{s.matricule}</Txt>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Txt
                      variant="strong"
                      color={s.markedAt ? colors.greenDark : data.open ? colors.inkSoft : colors.red}
                    >
                      {s.markedAt ? formatTime(s.markedAt) : data.open ? 'En attente' : 'Absent'}
                    </Txt>
                    {s.method === 'manual' && <Txt variant="small">à la main</Txt>}
                  </View>
                </Row>
              ))}
            </List>
          )}
          {hidden > 0 && (
            <Button kind="secondary" label={`Afficher la suite (${hidden})`} onPress={showMore} />
          )}
          {data.open && total > 0 && exportButton}
        </View>
      </Columns>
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
    <Txt center color={colors.onBlueSoft} style={{ fontVariant: ['tabular-nums'] }}>
      Fin de l’appel dans {formatDuration(left)}
    </Txt>
  );
}

const styles = StyleSheet.create({
  stageColumn: { flex: 1, backgroundColor: colors.blue },
  stageContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  stage: { gap: 16 },
  qrBox: {
    alignSelf: 'center',
    padding: 20,
    borderRadius: 20,
    backgroundColor: '#fff',
  },
});
