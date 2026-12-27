import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Banner,
  Button,
  Card,
  Choice,
  Columns,
  List,
  Loading,
  Pill,
  Row,
  Screen,
  Section,
  Txt,
  problemFrom,
  useWide,
} from '@/components/ui';
import { api, errorMessage, type CourseDetail } from '@/lib/api';
import { formatDateTime, plural } from '@/lib/format';
import { shareText } from '@/lib/share';
import { colors } from '@/lib/theme';
import { useApi } from '@/lib/use-api';
import { useMore } from '@/lib/use-more';

const SESSIONS_SHOWN = 5;

export default function Course() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const wide = useWide();
  const { data, error, reload } = useApi<CourseDetail>(`/courses/${id}`);
  const [minutes, setMinutes] = useState(15);
  const [startError, setStartError] = useState<string | null>(null);
  if (!data) return <Loading error={error} retry={reload} />;

  const { course, sessions, students } = data;
  const current = sessions.find((s) => s.open);
  const openSession = (sessionId: number) => router.push(`/professor/session/${sessionId}`);
  const start = async () => {
    setStartError(null);
    try {
      openSession((await api<{ id: number }>('POST', `/courses/${id}/sessions`, { minutes })).id);
    } catch (e) {
      setStartError(errorMessage(e));
    }
  };

  return (
    <Screen
      wide
      onRefresh={reload}
      problem={problemFrom(startError, () => setStartError(null), error, reload)}
      hero={
        current ? (
          <Button icon="scan" label="Afficher le QR code" onPress={() => openSession(current.id)} />
        ) : (
          <View style={wide ? styles.launchWide : { gap: 16 }}>
            <View style={[{ gap: 8 }, wide && { flex: 1 }]}>
              <Txt variant="strong" color={colors.paper}>
                Durée de l’appel
              </Txt>
              <Choice
                value={minutes}
                onChange={setMinutes}
                options={[5, 15, 30, 60].map((m) => ({ value: m, label: `${m} min` }))}
              />
            </View>
            <View style={wide && { flex: 1 }}>
              <Button icon="play" label="Lancer la séance" onPress={start} />
            </View>
          </View>
        )
      }
    >
      <Stack.Screen options={{ title: course.name }} />
      <Columns>
        <View style={{ gap: 28 }}>
          <JoinCode name={course.name} code={course.joinCode} />
          <Sessions sessions={sessions} onOpen={openSession} />
        </View>
        <Students students={students} />
      </Columns>
    </Screen>
  );
}

function JoinCode({ name, code }: { name: string; code: string }) {
  const [notice, setNotice] = useState<string | null>(null);
  const share = async () =>
    setNotice(
      await shareText(`Rejoignez le cours «\u00a0${name}\u00a0» dans Presenza avec le code ${code}.`),
    );
  return (
    <Card>
      <Txt>Code à donner aux étudiants pour rejoindre le cours</Txt>
      <View style={styles.codeRow}>
        <Txt variant="display" accessibilityRole="none" color={colors.blue} selectable style={styles.code}>
          {code}
        </Txt>
        <Button
          small
          kind="secondary"
          icon="share"
          label="Partager"
          accessibilityLabel="Partager le code du cours"
          onPress={share}
        />
      </View>
      {notice && <Banner tone="info">{notice}</Banner>}
    </Card>
  );
}

function Sessions({
  sessions,
  onOpen,
}: {
  sessions: CourseDetail['sessions'];
  onOpen: (id: number) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? sessions : sessions.slice(0, SESSIONS_SHOWN);
  return (
    <Section title="Séances">
      {sessions.length === 0 && <Txt>Aucune séance pour le moment.</Txt>}
      {sessions.length > 0 && (
        <List>
          {shown.map((s, i) => (
            <Row
              key={s.id}
              first={i === 0}
              onPress={() => onOpen(s.id)}
              accessibilityLabel={`Séance du ${formatDateTime(s.startedAt)}, ${plural(s.present, 'présent')}${s.open ? ', en cours' : ''}`}
            >
              <View style={{ flex: 1 }}>
                <Txt variant="strong">{formatDateTime(s.startedAt)}</Txt>
                <Txt variant="small">{plural(s.present, 'présent')}</Txt>
              </View>
              {s.open && <Pill>En cours</Pill>}
            </Row>
          ))}
        </List>
      )}
      {shown.length < sessions.length && (
        <Button
          kind="secondary"
          label={`Afficher les ${sessions.length} séances`}
          onPress={() => setExpanded(true)}
        />
      )}
    </Section>
  );
}

function Students({ students }: { students: CourseDetail['students'] }) {
  const [order, setOrder] = useState<'name' | 'absences'>('name');
  const absences = (s: CourseDetail['students'][number]) => s.sessions - s.attended;
  // The server already sorts by name.
  const sorted = order === 'name' ? students : [...students].sort((a, b) => absences(b) - absences(a));
  const { visible, hidden, showMore } = useMore(sorted);
  return (
    <Section title="Étudiants">
      {students.length === 0 && (
        <Txt>Personne n’a encore rejoint ce cours. Partagez le code pour inscrire vos étudiants.</Txt>
      )}
      {students.length > 1 && (
        <Choice
          value={order}
          onChange={setOrder}
          options={[
            { value: 'name', label: 'Par nom' },
            { value: 'absences', label: 'Par absences' },
          ]}
        />
      )}
      {students.length > 0 && (
        <List>
          {visible.map((s, i) => (
            <Row key={s.id} first={i === 0}>
              <View style={{ flex: 1 }}>
                <Txt variant="strong">{s.name}</Txt>
                <Txt variant="small">{s.matricule}</Txt>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Txt variant="strong" color={absences(s) > 0 ? colors.red : colors.ink}>
                  {plural(absences(s), 'absence')}
                </Txt>
                <Txt variant="small">sur {plural(s.sessions, 'séance')}</Txt>
              </View>
            </Row>
          ))}
        </List>
      )}
      {hidden > 0 && <Button kind="secondary" label={`Afficher la suite (${hidden})`} onPress={showMore} />}
    </Section>
  );
}

const styles = StyleSheet.create({
  launchWide: { flexDirection: 'row', alignItems: 'flex-end', gap: 32 },
  codeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  code: { fontSize: 36, lineHeight: 44, letterSpacing: 5 },
});
