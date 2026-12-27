import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import type { TextInput } from 'react-native';
import { Banner, Button, Card, Choice, Field, Screen, Txt } from '@/components/ui';
import { api, ApiError, errorMessage, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { validate } from '@/lib/validate';

export default function Register() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [role, setRole] = useState<'student' | 'professor'>('student');
  const [name, setName] = useState('');
  const [matricule, setMatricule] = useState('');
  const [password, setPassword] = useState('');
  // A field is judged once the person leaves it, not while they are still typing.
  const [checked, setChecked] = useState({ name: false, matricule: false, password: false });
  const [taken, setTaken] = useState<string | null>(null);
  const nameInput = useRef<ComponentRef<typeof TextInput>>(null);
  const matriculeInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const problems = {
    name: validate.name(name),
    matricule:
      validate.matricule(matricule) ??
      (matricule === taken ? 'Ce matricule a déjà un compte. Connectez-vous ou corrigez-le.' : null),
    password: validate.newPassword(password),
  };
  const shown = (field: keyof typeof problems) => (checked[field] ? problems[field] : null);
  // Passing through an empty field is not a mistake yet.
  const leave = (field: keyof typeof problems, value: string) => {
    if (value) setChecked((c) => ({ ...c, [field]: true }));
  };

  const submit = async () => {
    setError(null);
    setChecked({ name: true, matricule: true, password: true });
    if (problems.name) return nameInput.current?.focus();
    if (problems.matricule) return matriculeInput.current?.focus();
    if (problems.password) return passwordInput.current?.focus();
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
      if (e instanceof ApiError && e.code === 'matricule_taken') {
        setTaken(matricule);
        matriculeInput.current?.focus();
        return;
      }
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
      <Txt variant="strong">Vous êtes</Txt>
      <Choice
        value={role}
        onChange={setRole}
        options={[
          { value: 'student', label: 'Étudiant' },
          { value: 'professor', label: 'Enseignant' },
        ]}
      />
      {role === 'professor' && (
        <Txt variant="small">Un administrateur validera votre compte avant la première connexion.</Txt>
      )}
      <Field
        ref={nameInput}
        label="Nom complet"
        error={shown('name')}
        onBlur={() => leave('name', name)}
        value={name}
        onChangeText={setName}
        autoComplete="name"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => matriculeInput.current?.focus()}
      />
      <Field
        ref={matriculeInput}
        label="Matricule"
        error={shown('matricule')}
        onBlur={() => leave('matricule', matricule)}
        value={matricule}
        onChangeText={setMatricule}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="username-new"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
      />
      <Field
        ref={passwordInput}
        label="Mot de passe"
        hint="8 caractères minimum"
        error={shown('password')}
        onBlur={() => leave('password', password)}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="new-password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {error && <Banner>{error}</Banner>}
      <Button label="S’enregistrer" onPress={submit} />
    </Screen>
  );
}
