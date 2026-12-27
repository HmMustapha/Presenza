import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { Banner, Button, Card, Choice, List, Pending, Pill, Row, Screen, Txt } from '@/components/ui';
import { api, errorMessage, type CourseDetail } from '@/lib/api';
import { formatDateTime, plural } from '@/lib/format';
import { colors } from '@/lib/theme';
import { useApi } from '@/lib/use-api';

export default function Course() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { data, error, reload } = useApi<CourseDetail>(`/courses/${id}`);
  const [minutes, setMinutes] = useState(15);
  const [startError, setStartError] = useState<string | null>(null);
  if (!data) return <Pending error={error} retry={reload} />;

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
      onRefresh={reload}
      hero={
        current ? (
          <Button icon="scan" label="Reprendre la séance en cours" onPress={() => openSession(current.id)} />
        ) : (
          <>
            <Txt variant="strong" color={colors.paper}>
              Durée de l’appel, en minutes
            </Txt>
            <Choice
              value={minutes}
              onChange={setMinutes}
              options={[5, 15, 30, 60].map((m) => ({ value: m, label: String(m) }))}
            />
            <Button icon="play" label="Lancer la séance" onPress={start} />
          </>
        )
      }
    >
      <Stack.Screen options={{ title: course.name }} />
      {(startError ?? error) && <Banner>{(startError ?? error)!}</Banner>}

      <Card>
        <Txt>Code à donner aux étudiants pour rejoindre le cours</Txt>
        <Txt
          variant="display"
          color={colors.blue}
          selectable
          style={{ fontSize: 40, lineHeight: 48, letterSpacing: 6 }}
        >
          {course.joinCode}
        </Txt>
      </Card>

      <Txt variant="title" style={{ marginTop: 12 }}>
        Séances
      </Txt>
      {sessions.length === 0 && <Txt>Aucune séance pour le moment.</Txt>}
      {sessions.length > 0 && (
        <List>
          {sessions.map((s, i) => (
            <Row key={s.id} first={i === 0}>
              <View style={{ flex: 1 }}>
                <Txt variant="strong">{formatDateTime(s.startedAt)}</Txt>
                <Txt variant="small">{plural(s.present, 'présent')}</Txt>
                {s.open && <Pill>En cours</Pill>}
              </View>
              <Button
                small
                kind="secondary"
                label="Voir"
                accessibilityLabel={`Voir la séance du ${formatDateTime(s.startedAt)}`}
                onPress={() => openSession(s.id)}
              />
            </Row>
          ))}
        </List>
      )}

      <Txt variant="title" style={{ marginTop: 12 }}>
        Étudiants
      </Txt>
      {students.length === 0 && <Txt>Personne n’a encore rejoint ce cours. Partagez le code ci-dessus.</Txt>}
      {students.length > 0 && (
        <List>
          {students.map((s, i) => (
            <Row key={s.id} first={i === 0}>
              <View style={{ flex: 1 }}>
                <Txt variant="strong">{s.name}</Txt>
                <Txt variant="small">{s.matricule}</Txt>
              </View>
              <Txt variant="strong" accessibilityLabel={`Présent à ${s.attended} séances sur ${s.sessions}`}>
                {s.attended} / {s.sessions}
              </Txt>
            </Row>
          ))}
        </List>
      )}
    </Screen>
  );
}
