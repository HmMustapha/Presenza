import { Lexend_400Regular } from '@expo-google-fonts/lexend/400Regular';
import { Lexend_600SemiBold } from '@expo-google-fonts/lexend/600SemiBold';
import { Lexend_700Bold } from '@expo-google-fonts/lexend/700Bold';
import { useFonts } from 'expo-font';
import { Stack, useCanGoBack, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import '@/global.css';
import { Button, Pending } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { colors, fonts } from '@/lib/theme';

export default function RootLayout() {
  return (
    <AuthProvider>
      <Navigator />
    </AuthProvider>
  );
}

function Navigator() {
  const [fontsLoaded, fontError] = useFonts({ Lexend_400Regular, Lexend_600SemiBold, Lexend_700Bold });
  const { state, restore, signOut } = useAuth();

  if ((!fontsLoaded && !fontError) || state.status === 'loading' || state.status === 'offline') {
    return (
      <>
        <StatusBar style="dark" />
        <Pending error={state.status === 'offline' ? state.message : null} retry={restore} />
      </>
    );
  }

  const role = state.status === 'signedIn' ? state.user.role : null;
  // The guards change in the same render that signs a user in or out, so the router has to do the
  // redirecting: navigating from a screen would run before the new routes are available.
  const home = role ? `${role}/index` : 'sign-in';
  const askSignOut = async () => {
    const ok = await confirm(
      'Se déconnecter ?',
      'Il faudra votre matricule et votre mot de passe pour revenir.',
      'Se déconnecter',
    );
    if (ok) await signOut();
  };
  const homeOptions = {
    headerBackVisible: false,
    headerLeft: () => null,
    headerRight: () => (
      <View style={process.env.EXPO_OS === 'web' && { marginRight: 16 }}>
        <Button small kind="onBlue" label="Déconnexion" onPress={askSignOut} />
      </View>
    ),
  };

  return (
    <>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerTitleStyle: { fontFamily: fonts.bold, fontSize: 18 },
          headerTintColor: colors.paper,
          headerStyle: { backgroundColor: colors.blue },
          headerShadowVisible: false,
          headerBackButtonDisplayMode: 'minimal',
          contentStyle: { backgroundColor: colors.ground },
          // A refreshed browser page has no screen to go back to, so the usual arrow would disappear.
          ...(process.env.EXPO_OS === 'web' && { headerLeft: WebBackButton }),
        }}
      >
        <Stack.Protected guard={false} redirectTo={home}>
          <Stack.Screen name="index" />
        </Stack.Protected>
        <Stack.Protected guard={role === null} redirectTo={home}>
          <Stack.Screen name="sign-in" options={{ headerShown: false, title: 'Connexion' }} />
          <Stack.Screen name="register" options={{ title: 'Inscription' }} />
        </Stack.Protected>
        <Stack.Protected guard={role === 'student'} redirectTo={home}>
          <Stack.Screen name="student/index" options={{ title: 'Presenza', ...homeOptions }} />
          <Stack.Screen name="student/scan" options={{ title: 'Scanner' }} />
        </Stack.Protected>
        <Stack.Protected guard={role === 'professor'} redirectTo={home}>
          <Stack.Screen name="professor/index" options={{ title: 'Presenza', ...homeOptions }} />
          <Stack.Screen name="professor/course/[id]" options={{ title: 'Cours' }} />
          <Stack.Screen name="professor/session/[id]" options={{ title: 'Séance' }} />
        </Stack.Protected>
        <Stack.Protected guard={role === 'admin'} redirectTo={home}>
          <Stack.Screen name="admin/index" options={{ title: 'Administration', ...homeOptions }} />
        </Stack.Protected>
      </Stack>
    </>
  );
}

function WebBackButton() {
  const router = useRouter();
  const canGoBack = useCanGoBack();
  return (
    <View style={{ marginHorizontal: 16 }}>
      <Button
        small
        kind="onBlue"
        icon="back"
        label="Retour"
        onPress={() => (canGoBack ? router.back() : router.replace('/'))}
      />
    </View>
  );
}
