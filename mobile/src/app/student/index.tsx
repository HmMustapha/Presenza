import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Module, ModuleGrid } from '@/components/modules';
import { Banner, Button, Card, Field, List, Pending, Screen, Txt } from '@/components/ui';
import { api, errorMessage, type HistoryEntry, type StudentCourse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { formatDateTime, plural } from '@/lib/format';
import { shareText } from '@/lib/share';
import { colors } from '@/lib/theme';
import { useApi } from '@/lib/use-api';

const STATUS = {
  present: { label: 'Présent', color: colors.greenDark },
  absent: { label: 'Absent', color: colors.red },
  open: { label: 'En cours', color: colors.blue },
};

export default function StudentHome() {
  const router = useRouter();
  const { state } = useAuth();
  const courses = useApi<{ courses: StudentCourse[] }>('/student/courses');
  const history = useApi<{ history: HistoryEntry[] }>('/student/history');
  const [notice, setNotice] = useState<string | null>(null);

  const reload = async () => {
    await Promise.all([courses.reload(), history.reload()]);
  };
  const error = courses.error ?? history.error;
  if (!courses.data || !history.data) return <Pending error={error} retry={reload} />;

  const entries = history.data.history;
  const share = async () => {
    if (state.status !== 'signedIn') return;
    const lines = entries.map(
      (h) => `${formatDateTime(h.startedAt)} · ${h.course} : ${STATUS[h.status].label}`,
    );
    setNotice(
      await shareText([`Présences de ${state.user.name} (${state.user.matricule})`, '', ...lines].join('\n')),
    );
  };

  return (
    <Screen
      onRefresh={reload}
      hero={
        <>
          <View>
            <Txt variant="display" color={colors.paper}>
              Bonjour !
            </Txt>
            {state.status === 'signedIn' && (
              <Txt color={colors.onBlueSoft}>
                {state.user.name}, {state.user.matricule}
              </Txt>
            )}
          </View>
          <Button icon="scan" label="Scanner le QR code" onPress={() => router.push('/student/scan')} />
        </>
      }
    >
      {error && <Banner>{error}</Banner>}
      <Txt variant="title">Mes cours</Txt>
      {courses.data.courses.map((c) => (
        <CourseCard key={c.id} course={c} history={entries.filter((h) => h.courseId === c.id)} />
      ))}
      <JoinCourse empty={courses.data.courses.length === 0} onJoined={reload} />

      <Txt variant="title" style={styles.section}>
        Historique
      </Txt>
      {entries.length === 0 ? (
        <Txt>Vos présences apparaîtront ici après la première séance.</Txt>
      ) : (
        <>
          <List>
            <View style={{ paddingTop: 14 }}>
              {entries.map((h, i) => (
                <View key={h.sessionId} style={styles.entry}>
                  <View style={styles.rail}>
                    <View
                      style={[
                        styles.line,
                        i === 0 && { top: 4 },
                        i === entries.length - 1 && { bottom: undefined, height: 4 },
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
          {notice && <Banner tone="info">{notice}</Banner>}
          <Button icon="share" label="Partager l’historique" kind="secondary" onPress={share} />
        </>
      )}
    </Screen>
  );
}

function CourseCard({ course, history }: { course: StudentCourse; history: HistoryEntry[] }) {
  const past =
    course.sessions === 0
      ? 'Aucune séance terminée'
      : `Présent à ${course.attended} sur ${plural(course.sessions, 'séance')}`;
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
        {history.length === 0
          ? 'Aucune séance pour le moment'
          : history.some((h) => h.status === 'open')
            ? `${past}, une séance en cours`
            : past}
      </Txt>
    </Card>
  );
}

function JoinCourse({ empty, onJoined }: { empty: boolean; onJoined: () => Promise<void> }) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    try {
      await api('POST', '/student/courses', { code });
      await onJoined();
      setCode('');
      setOpen(false);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (!open && !empty) {
    return <Button icon="plus" label="Rejoindre un cours" kind="secondary" onPress={() => setOpen(true)} />;
  }
  return (
    <Card>
      <Txt>Entrez le code à 6 caractères donné par votre enseignant.</Txt>
      {error && <Banner>{error}</Banner>}
      <Field
        label="Code du cours"
        value={code}
        onChangeText={setCode}
        autoCapitalize="characters"
        autoCorrect={false}
        maxLength={6}
        onSubmitEditing={submit}
      />
      <Button label="Rejoindre le cours" kind={empty ? 'primary' : 'secondary'} onPress={submit} />
    </Card>
  );
}

const styles = StyleSheet.create({
  section: { marginTop: 12 },
  entry: { flexDirection: 'row', gap: 14 },
  rail: { width: 18, alignItems: 'center' },
  line: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: colors.line },
});
