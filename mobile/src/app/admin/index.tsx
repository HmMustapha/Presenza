import { useState } from 'react';
import { View } from 'react-native';
import { Banner, Button, Field, List, Pending, Row, Screen, Txt } from '@/components/ui';
import { api, errorMessage, type AdminOverview, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { plural } from '@/lib/format';
import { colors } from '@/lib/theme';
import { useApi } from '@/lib/use-api';

const ROLES = { student: 'Étudiant', professor: 'Enseignant', admin: 'Administrateur' };

const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export default function Admin() {
  const { state } = useAuth();
  const { data, error, reload } = useApi<AdminOverview>('/admin/overview');
  const [query, setQuery] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  if (!data) return <Pending error={error} retry={reload} />;

  const myId = state.status === 'signedIn' ? state.user.id : null;
  const pending = data.users.filter((u) => u.status === 'pending');
  const others = data.users.filter(
    (u) => u.status !== 'pending' && fold(`${u.name} ${u.matricule}`).includes(fold(query.trim())),
  );

  const setStatus = async (user: User, status: 'active' | 'disabled') => {
    setActionError(null);
    if (status === 'disabled') {
      const ok = await confirm(
        user.status === 'pending' ? `Refuser ${user.name} ?` : `Désactiver ${user.name} ?`,
        'Cette personne ne pourra pas se connecter. Vous pourrez réactiver le compte plus tard.',
        user.status === 'pending' ? 'Refuser' : 'Désactiver',
      );
      if (!ok) return;
    }
    try {
      await api('PATCH', `/admin/users/${user.id}`, { status });
      await reload();
    } catch (e) {
      setActionError(errorMessage(e));
    }
  };

  return (
    <Screen
      onRefresh={reload}
      hero={
        <Txt color={colors.paper}>
          {plural(data.users.length, 'compte')}, {data.counts.courses} cours,{' '}
          {plural(data.counts.sessions, 'séance')}, {plural(data.counts.attendances, 'présence')}
        </Txt>
      }
    >
      {(actionError ?? error) && <Banner>{(actionError ?? error)!}</Banner>}

      {pending.length > 0 && (
        <View style={{ gap: 12 }}>
          <Txt variant="title">Enseignants à valider</Txt>
          <List>
            {pending.map((u, i) => (
              <Row key={u.id} first={i === 0}>
                <Identity user={u} />
                <Button
                  small
                  label="Valider"
                  accessibilityLabel={`Valider ${u.name}`}
                  onPress={() => setStatus(u, 'active')}
                />
                <Button
                  small
                  kind="danger"
                  label="Refuser"
                  accessibilityLabel={`Refuser ${u.name}`}
                  onPress={() => setStatus(u, 'disabled')}
                />
              </Row>
            ))}
          </List>
        </View>
      )}

      <Txt variant="title">Comptes</Txt>
      <Field
        label="Rechercher un nom ou un matricule"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />
      {others.length === 0 && <Txt>Aucun compte ne correspond.</Txt>}
      {others.length > 0 && (
        <List>
          {others.map((u, i) => (
            <Row key={u.id} first={i === 0}>
              <Identity user={u} />
              {u.id !== myId &&
                (u.status === 'active' ? (
                  <Button
                    small
                    kind="secondary"
                    label="Désactiver"
                    accessibilityLabel={`Désactiver ${u.name}`}
                    onPress={() => setStatus(u, 'disabled')}
                  />
                ) : (
                  <Button
                    small
                    label="Réactiver"
                    accessibilityLabel={`Réactiver ${u.name}`}
                    onPress={() => setStatus(u, 'active')}
                  />
                ))}
            </Row>
          ))}
        </List>
      )}
    </Screen>
  );
}

function Identity({ user }: { user: User }) {
  return (
    <View style={{ flex: 1 }}>
      <Txt variant="strong">{user.name}</Txt>
      <Txt variant="small">
        {ROLES[user.role]}, {user.matricule}
      </Txt>
      {user.status === 'disabled' && (
        <Txt variant="small" color={colors.red}>
          Désactivé
        </Txt>
      )}
    </View>
  );
}
