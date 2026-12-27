import { useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';
import { Module, ModuleGrid } from '@/components/modules';
import {
  Banner,
  Button,
  Card,
  Choice,
  Columns,
  Field,
  List,
  Loading,
  Screen,
  Section,
  Txt,
  problemFrom,
  useWide,
} from '@/components/ui';
import { api, errorMessage, type HistoryEntry, type StudentCourse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTime, plural } from '@/lib/format';
import { shareText } from '@/lib/share';
import { colors, fonts } from '@/lib/theme';
import { useApi } from '@/lib/use-api';

const STATUS = {
  present: { label: 'Présent', color: colors.greenDark },
  absent: { label: 'Absent', color: colors.red },
  open: { label: 'En cours', color: colors.blue },
};
/** Often enough for a session to show up while the student waits for it. */
const POLL_MS = 15_000;
const HISTORY_SHOWN = 8;

export default function StudentHome() {
  const router = useRouter();
  const wide = useWide();
  const { state } = useAuth();
  // Set by the scan screen, when the code belongs to a course the student has not joined.
  const { join } = useLocalSearchParams<{ join?: string }>();
  const courses = useApi<{ courses: StudentCourse[] }>('/student/courses', POLL_MS);
  const history = useApi<{ history: HistoryEntry[] }>('/student/history', POLL_MS);
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState<string | null>(null);

  const reload = async () => {
    await Promise.all([courses.reload(), history.reload()]);
  };
  const error = courses.error ?? history.error;
  if (!courses.data || !history.data) return <Loading error={error} retry={reload} />;

  const entries = history.data.history;
  const open = entries.filter((h) => h.status === 'open');
  const user = state.status === 'signedIn' ? state.user : null;
  const empty = courses.data.courses.length === 0;
  const showJoin = joining || empty || join !== undefined;
  const stopJoining = () => {
    setJoining(false);
    if (join !== undefined) router.setParams({ join: undefined });
  };

  const scan = (
    <Button
      icon="scan"
      label="Scanner le QR code"
      onPress={() => {
        setJoined(null);
        router.push('/student/scan');
      }}
    />
  );

  return (
    <Screen
      wide
      onRefresh={reload}
      problem={problemFrom(null, () => {}, error, reload)}
      footer={wide ? undefined : scan}
      hero={
        <View style={wide ? styles.heroWide : { gap: 16 }}>
          <View style={{ flexShrink: 1 }}>
            <Txt variant="display" color={colors.paper}>
              Bonjour !
            </Txt>
            {user && (
              <Txt color={colors.onBlueSoft}>
                {user.name}, {user.matricule}
              </Txt>
            )}
          </View>
          {open.length > 0 && (
            <View style={styles.openPanel} accessibilityLiveRegion="polite">
              {open.map((h) => (
                <View key={h.sessionId} style={styles.openRow}>
                  <Module state="open" size={26} />
                  <View style={{ flex: 1 }}>
                    <Txt variant="strong" color={colors.paper}>
                      {h.course}
                    </Txt>
                    <Txt variant="small" color={colors.onBlueSoft}>
                      Appel en cours, scannez le QR code.
                    </Txt>
                  </View>
                </View>
              ))}
            </View>
          )}
          {wide && scan}
        </View>
      }
    >
      <Columns>
        <Section
          title="Mes cours"
          action={
            !showJoin && (
              <Button
                small
                kind="secondary"
                icon="plus"
                label="Rejoindre"
                accessibilityLabel="Rejoindre un cours"
                onPress={() => {
                  setJoined(null);
                  setJoining(true);
                }}
              />
            )
          }
        >
          {joined && <Banner tone="info">{`Vous avez rejoint le cours «\u00a0${joined}\u00a0».`}</Banner>}
          {showJoin && (
            <JoinCourse
              onCancel={empty ? undefined : stopJoining}
              onJoined={async (name) => {
                await reload();
                setJoined(name);
                stopJoining();
              }}
            />
          )}
          {courses.data.courses.map((c) => (
            <CourseCard key={c.id} course={c} history={entries.filter((h) => h.courseId === c.id)} />
          ))}
        </Section>
        <History entries={entries} owner={user ? `${user.name} (${user.matricule})` : ''} />
      </Columns>
    </Screen>
  );
}

function CourseCard({ course, history }: { course: StudentCourse; history: HistoryEntry[] }) {
  return (
    <Card>
      <View>
        <Txt variant="strong" style={{ fontSize: 18 }}>
          {course.name}
        </Txt>
        <Txt variant="small">{course.professor}</Txt>
      </View>
      {history.length > 0 && <ModuleGrid size={20} states={history.map((h) => h.status).reverse()} />}
      <Txt variant="small">
        {course.sessions === 0
          ? 'Aucune séance terminée'
          : `Présent à ${course.attended} sur ${plural(course.sessions, 'séance')}`}
      </Txt>
    </Card>
  );
}

type Filter = 'all' | 'present' | 'absent';

function History({ entries, owner }: { entries: HistoryEntry[]; owner: string }) {
  const [filter, setFilter] = useState<Filter>('all');
  const [expanded, setExpanded] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const matching = filter === 'all' ? entries : entries.filter((h) => h.status === filter);
  const shown = expanded ? matching : matching.slice(0, HISTORY_SHOWN);
  const count = (status: HistoryEntry['status']) => entries.filter((h) => h.status === status).length;

  // Always everything, whatever the filter: a partial list would look like the full record.
  const share = async () => {
    const lines = entries.map(
      (h) => `${formatDateTime(h.startedAt)} · ${h.course} : ${STATUS[h.status].label}`,
    );
    setNotice(await shareText([`Présences de ${owner}`, '', ...lines].join('\n')));
  };

  return (
    <Section
      title="Historique"
      action={
        entries.length > 0 && (
          <Button
            small
            kind="secondary"
            icon="share"
            label="Partager"
            accessibilityLabel="Partager l’historique"
            onPress={share}
          />
        )
      }
    >
      {notice && <Banner tone="info">{notice}</Banner>}
      {entries.length === 0 ? (
        <Txt>Vos présences apparaîtront ici après la première séance.</Txt>
      ) : (
        <Choice
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'all', label: 'Séances', count: entries.length },
            { value: 'present', label: 'Présences', count: count('present') },
            { value: 'absent', label: 'Absences', count: count('absent') },
          ]}
        />
      )}
      {entries.length > 0 && shown.length === 0 && (
        <Txt>{filter === 'absent' ? 'Aucune absence.' : 'Aucune présence pour le moment.'}</Txt>
      )}
      {shown.length > 0 && (
        <List>
          <View style={styles.timeline}>
            {shown.map((h, i) => (
              <View key={h.sessionId} style={styles.entry}>
                <View style={styles.rail}>
                  <View
                    style={[
                      styles.line,
                      i === 0 && { top: 4 },
                      i === shown.length - 1 && { bottom: undefined, height: 4 },
                    ]}
                  />
                  <View style={{ marginTop: 3 }}>
                    <Module state={h.status} size={18} />
                  </View>
                </View>
                <View style={{ flex: 1, paddingBottom: 18 }}>
                  <Txt variant="strong">{h.course}</Txt>
                  <Txt variant="small">{formatDateTime(h.startedAt)}</Txt>
                </View>
                <Txt variant="strong" color={STATUS[h.status].color}>
                  {STATUS[h.status].label}
                </Txt>
              </View>
            ))}
          </View>
        </List>
      )}
      {shown.length < matching.length && (
        <Button
          kind="secondary"
          label={`Afficher les ${matching.length} séances`}
          onPress={() => setExpanded(true)}
        />
      )}
    </Section>
  );
}

function JoinCourse({
  onJoined,
  onCancel,
}: {
  onJoined: (name: string) => Promise<void>;
  onCancel?: () => void;
}) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  const fail = (message: string) => {
    setError(message);
    input.current?.focus();
  };

  const submit = async () => {
    if (code.length < 6) return fail('Le code du cours comporte 6 caractères.');
    setError(null);
    try {
      const { course } = await api<{ course: { name: string } }>('POST', '/student/courses', { code });
      await onJoined(course.name);
    } catch (e) {
      fail(errorMessage(e));
    }
  };

  return (
    <Card>
      <Field
        ref={input}
        label="Code du cours"
        error={error}
        hint="6 caractères, donnés par votre enseignant"
        value={code}
        // A pasted code often comes with spaces around it.
        onChangeText={(t) => {
          setCode(t.replace(/\s/g, '').toUpperCase().slice(0, 6));
          setError(null);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="off"
        autoFocus={onCancel !== undefined}
        returnKeyType="go"
        onSubmitEditing={submit}
        style={styles.code}
      />
      <Button label="Rejoindre le cours" kind="secondary" onPress={submit} />
      {onCancel && <Button small kind="quiet" label="Annuler" onPress={onCancel} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  heroWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 32 },
  openPanel: { flexShrink: 1, backgroundColor: colors.blueDeep, borderRadius: 14, padding: 14, gap: 12 },
  openRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  code: { fontFamily: fonts.bold, fontSize: 24, letterSpacing: 6 },
  timeline: { paddingTop: 16, paddingHorizontal: 18 },
  entry: { flexDirection: 'row', gap: 14 },
  rail: { width: 18, alignItems: 'center' },
  line: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: colors.line },
});
