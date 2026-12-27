import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Banner, Button, Card, Choice, Field, Screen, Txt } from '@/components/ui';
import { api, errorMessage, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth';

export default function Register() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [role, setRole] = useState<'student' | 'professor'>('student');
  const [name, setName] = useState('');
  const [matricule, setMatricule] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async () => {
    setError(null);
    try {
      const r = await api<{ user: User; token: string | null }>('POST', '/auth/register', {
        role,
        name,
        matricule,
        password,
      });
      if (r.token) await signIn(r.user, r.token);
      else setPending(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  if (pending) {
    return (
      <Screen>
        <Card>
          <Txt variant="title">Compte créé</Txt>
          <Txt>
            Un administrateur doit confirmer que vous êtes enseignant. Vous pourrez ensuite vous connecter
            avec votre matricule.
          </Txt>
          <Button label="Retour à la connexion" onPress={() => router.dismissTo('/sign-in')} />
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Choice
        value={role}
        onChange={setRole}
        options={[
          { value: 'student', label: 'Étudiant' },
          { value: 'professor', label: 'Enseignant' },
        ]}
      />
      {error && <Banner>{error}</Banner>}
      <Field label="Nom complet" value={name} onChangeText={setName} autoComplete="name" />
      <Field
        label="Matricule"
        value={matricule}
        onChangeText={setMatricule}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="username-new"
      />
      <Field
        label="Mot de passe (8 caractères minimum)"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        onSubmitEditing={submit}
      />
      <Button label="S’enregistrer" onPress={submit} />
    </Screen>
  );
}
