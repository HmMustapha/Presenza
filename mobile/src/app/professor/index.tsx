import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Module } from '@/components/modules';
import {
  Banner,
  Button,
  Card,
  Field,
  List,
  Pending,
  Row,
  Screen,
  Section,
  Txt,
  useWide,
} from '@/components/ui';
import { api, errorMessage, type ProfessorCourse } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { plural } from '@/lib/format';
import { colors } from '@/lib/theme';
import { useApi } from '@/lib/use-api';

const DEFAULT_MINUTES = 15;

export default function ProfessorHome() {
  const router = useRouter();
  const wide = useWide();
  const { state } = useAuth();
  const { data, error, reload } = useApi<{ courses: ProfessorCourse[] }>('/courses');
  const [adding, setAdding] = useState(false);
  const [startError, setStartError] = useState<string | null>(null);
  if (!data) return <Pending error={error} retry={reload} />;

  const { courses } = data;
  const empty = courses.length === 0;
  const running = courses.filter((c) => c.openSessionId !== null);
  const openSession = (id: number) => router.push(`/professor/session/${id}`);
  const start = async (courseId: number) => {
    setStartError(null);
    try {
      const { id } = await api<{ id: number }>('POST', `/courses/${courseId}/sessions`, {
        minutes: DEFAULT_MINUTES,
      });
      openSession(id);
    } catch (e) {
      setStartError(errorMessage(e));
    }
  };

  return (
    <Screen
      wide
      onRefresh={reload}
      hero={
        <>
          <View>
            <Txt variant="display" color={colors.paper}>
              Bonjour !
            </Txt>
            {state.status === 'signedIn' && <Txt color={colors.onBlueSoft}>{state.user.name}</Txt>}
          </View>
          {running.map((c) => (
            <View key={c.id} style={[styles.running, wide && styles.runningWide]}>
              <View style={styles.runningText}>
                <Module state="open" size={26} />
                <View style={{ flexShrink: 1 }}>
                  <Txt variant="strong" color={colors.paper}>
                    {c.name}
                  </Txt>
                  <Txt variant="small" color={colors.onBlueSoft}>
                    Séance en cours
                  </Txt>
                </View>
              </View>
              <Button
                icon="scan"
                label="Afficher le QR code"
                accessibilityLabel={`Afficher le QR code de ${c.name}`}
                onPress={() => openSession(c.openSessionId!)}
              />
            </View>
          ))}
        </>
      }
    >
      {(startError ?? error) && <Banner>{(startError ?? error)!}</Banner>}
      <Section
        title="Mes cours"
        action={
          !adding &&
          !empty && (
            <Button
              small
              kind="secondary"
              icon="plus"
              label="Ajouter"
              accessibilityLabel="Ajouter un cours"
              onPress={() => setAdding(true)}
            />
          )
        }
      >
        {(adding || empty) && <NewCourse onCancel={empty ? undefined : () => setAdding(false)} />}
        <View style={wide && styles.grid}>
          {courses.map((c) => (
            <View key={c.id} style={wide ? styles.cell : { marginBottom: 12 }}>
              <List>
                <Row
                  first
                  onPress={() => router.push(`/professor/course/${c.id}`)}
                  accessibilityLabel={`Ouvrir le cours ${c.name}`}
                >
                  <View style={{ flex: 1 }}>
                    <Txt variant="title">{c.name}</Txt>
                    <Txt variant="small">
                      {plural(c.students, 'étudiant')}, {plural(c.sessions, 'séance')}
                    </Txt>
                  </View>
                </Row>
                <View style={styles.cardAction}>
                  {c.openSessionId !== null ? (
                    <Txt variant="strong" color={colors.blue}>
                      Séance en cours
                    </Txt>
                  ) : c.students === 0 ? (
                    <Txt variant="small">Donnez le code {c.joinCode} aux étudiants pour commencer.</Txt>
                  ) : (
                    <Button
                      small
                      icon="play"
                      label={`Lancer une séance de ${DEFAULT_MINUTES} min`}
                      accessibilityLabel={`Lancer une séance de ${DEFAULT_MINUTES} minutes pour ${c.name}`}
                      onPress={() => start(c.id)}
                    />
                  )}
                </View>
              </List>
            </View>
          ))}
        </View>
      </Section>
    </Screen>
  );
}

function NewCourse({ onCancel }: { onCancel?: () => void }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    try {
      const { id } = await api<{ id: number }>('POST', '/courses', { name });
      setName('');
      onCancel?.();
      router.push(`/professor/course/${id}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  return (
    <Card>
      {!onCancel && <Txt>Créez votre premier cours pour lancer une séance.</Txt>}
      <Field
        label="Nom du cours"
        value={name}
        onChangeText={setName}
        maxLength={80}
        autoFocus={onCancel !== undefined}
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {error && <Banner>{error}</Banner>}
      <Button label="Créer le cours" onPress={submit} />
      {onCancel && <Button small kind="quiet" label="Annuler" onPress={onCancel} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  running: { backgroundColor: colors.blueDeep, borderRadius: 14, padding: 14, gap: 14 },
  runningWide: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  runningText: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  // Two per line; a lone last card keeps the same width as the others.
  cell: { width: '48%', flexGrow: 1, maxWidth: 512 },
  cardAction: { paddingHorizontal: 18, paddingBottom: 18, minHeight: 62, justifyContent: 'center' },
});
