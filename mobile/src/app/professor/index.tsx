import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Banner, Button, Card, Field, Pending, Pill, Screen, Txt } from '@/components/ui';
import { api, errorMessage, type ProfessorCourse } from '@/lib/api';
import { plural } from '@/lib/format';
import { useApi } from '@/lib/use-api';

export default function ProfessorHome() {
  const router = useRouter();
  const { data, error, reload } = useApi<{ courses: ProfessorCourse[] }>('/courses');
  if (!data) return <Pending error={error} retry={reload} />;

  return (
    <Screen onRefresh={reload}>
      {error && <Banner>{error}</Banner>}
      {data.courses.map((c) => (
        <Card key={c.id} onPress={() => router.push(`/professor/course/${c.id}`)}>
          <Txt variant="title">{c.name}</Txt>
          <Txt variant="small">
            {plural(c.students, 'étudiant')}, {plural(c.sessions, 'séance')}
          </Txt>
          {c.openSessionId !== null && <Pill>Séance en cours</Pill>}
        </Card>
      ))}
      <NewCourse empty={data.courses.length === 0} />
    </Screen>
  );
}

function NewCourse({ empty }: { empty: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    try {
      const { id } = await api<{ id: number }>('POST', '/courses', { name });
      setName('');
      setOpen(false);
      router.push(`/professor/course/${id}`);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (!open && !empty)
    return <Button icon="plus" label="Ajouter un cours" kind="secondary" onPress={() => setOpen(true)} />;
  return (
    <Card>
      {empty && <Txt>Créez votre premier cours pour lancer une séance.</Txt>}
      {error && <Banner>{error}</Banner>}
      <Field
        label="Nom du cours"
        value={name}
        onChangeText={setName}
        maxLength={80}
        onSubmitEditing={submit}
      />
      <Button label="Créer le cours" onPress={submit} />
    </Card>
  );
}
