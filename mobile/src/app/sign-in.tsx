import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, type TextInput } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/logo';
import { Banner, Button, Field, Screen, Txt, useWide } from '@/components/ui';
import { api, errorMessage, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

export default function SignIn() {
  const router = useRouter();
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const wide = useWide();
  const [matricule, setMatricule] = useState('');
  const [password, setPassword] = useState('');
  const [missing, setMissing] = useState({ matricule: false, password: false });
  const matriculeInput = useRef<ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<ComponentRef<typeof TextInput>>(null);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
    // An empty form would count as a failed attempt, and those are limited.
    const empty = { matricule: !matricule.trim(), password: !password };
    setMissing(empty);
    if (empty.matricule) return matriculeInput.current?.focus();
    if (empty.password) return passwordInput.current?.focus();
    try {
      const r = await api<{ user: User; token: string }>('POST', '/auth/login', { matricule, password });
      await signIn(r.user, r.token);
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const brand = (
    <View style={wide ? styles.brandWide : { gap: 14, paddingTop: insets.top + 28 }}>
      <Logo size={wide ? 112 : 76} onBlue />
      <View style={{ gap: 4 }}>
        <Txt variant="display" color={colors.paper} style={wide && { fontSize: 60, lineHeight: 72 }}>
          Presenza
        </Txt>
        <Txt color={colors.onBlueSoft} style={wide && { fontSize: 20, lineHeight: 30 }}>
          L’appel en trois secondes, avec un QR code.
        </Txt>
      </View>
    </View>
  );
  const form = (
    <>
      <Txt variant="title">Connexion</Txt>
      <Field
        ref={matriculeInput}
        label="Matricule"
        error={missing.matricule && !matricule.trim() ? 'Entrez votre matricule.' : null}
        value={matricule}
        onChangeText={setMatricule}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
      />
      <Field
        ref={passwordInput}
        label="Mot de passe"
        error={missing.password && !password ? 'Entrez votre mot de passe.' : null}
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        returnKeyType="go"
        onSubmitEditing={submit}
      />
      {error && <Banner>{error}</Banner>}
      <Button label="Se connecter" onPress={submit} />
      <View style={styles.signUp}>
        <Txt>Première visite ?</Txt>
        <Button small kind="secondary" label="Créer un compte" onPress={() => router.push('/register')} />
      </View>
    </>
  );

  if (!wide) return <Screen hero={brand}>{form}</Screen>;
  return (
    <View style={styles.columns}>
      {brand}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.formWide}
        keyboardShouldPersistTaps="handled"
      >
        {form}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  columns: { flex: 1, flexDirection: 'row', backgroundColor: colors.ground },
  brandWide: { flex: 1, backgroundColor: colors.blue, justifyContent: 'center', padding: 72, gap: 28 },
  signUp: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 8,
    paddingTop: 20,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  formWide: {
    flexGrow: 1,
    justifyContent: 'center',
    alignSelf: 'center',
    width: '100%',
    maxWidth: 500,
    padding: 40,
    gap: 16,
  },
});
