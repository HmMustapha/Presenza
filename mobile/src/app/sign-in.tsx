import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Logo } from '@/components/logo';
import { Banner, Button, Field, Screen, Txt } from '@/components/ui';
import { api, errorMessage, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

export default function SignIn() {
  const router = useRouter();
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const wide = useWindowDimensions().width >= 900;
  const [matricule, setMatricule] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    setError(null);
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
      {error && <Banner>{error}</Banner>}
      <Field
        label="Matricule"
        value={matricule}
        onChangeText={setMatricule}
        autoCapitalize="characters"
        autoCorrect={false}
        autoComplete="username"
      />
      <Field
        label="Mot de passe"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        onSubmitEditing={submit}
      />
      <Button label="Se connecter" onPress={submit} />
      <Button label="Créer un compte" kind="secondary" onPress={() => router.push('/register')} />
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
