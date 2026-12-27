import { useState } from 'react';
import { View } from 'react-native';
import {
  Button,
  Choice,
  Columns,
  Field,
  List,
  Loading,
  Row,
  Screen,
  Section,
  Txt,
  problemFrom,
} from '@/components/ui';
import { api, errorMessage, type AdminOverview, type User } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { fold, plural } from '@/lib/format';
import { colors } from '@/lib/theme';
import { useApi } from '@/lib/use-api';
import { useMore } from '@/lib/use-more';

const ROLES = { student: 'Étudiant', professor: 'Enseignant', admin: 'Administrateur' };

export default function Admin() {
  const { state } = useAuth();
  const { data, error, reload } = useApi<AdminOverview>('/admin/overview');
  const [role, setRole] = useState<'all' | 'student' | 'professor'>('all');
  const [query, setQuery] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const accounts = (data?.users ?? []).filter((u) => u.status !== 'pending');
  const shown = accounts.filter(
    (u) => (role === 'all' || u.role === role) && fold(`${u.name} ${u.matricule}`).includes(fold(query)),
  );
  const { visible, hidden, showMore } = useMore(shown);
  if (!data) return <Loading error={error} retry={reload} />;

  const myId = state.status === 'signedIn' ? state.user.id : null;
  const pending = data.users.filter((u) => u.status === 'pending');
  const count = (r: User['role']) => accounts.filter((u) => u.role === r).length;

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
      wide
      onRefresh={reload}
      problem={problemFrom(actionError, () => setActionError(null), error, reload)}
      hero={
        <View>
          <Txt variant="display" color={colors.paper}>
            Bonjour !
          </Txt>
          <Txt color={colors.onBlueSoft}>
            {data.counts.courses} cours, {plural(data.counts.sessions, 'séance')},{' '}
            {plural(data.counts.attendances, 'présence')}
          </Txt>
        </View>
      }
    >
      {pending.length > 0 && (
        <Section title={`Enseignants à valider (${pending.length})`}>
          <List>
            {pending.map((u, i) => (
              <Row key={u.id} first={i === 0}>
                <View style={{ flex: 1, gap: 12, paddingVertical: 4 }}>
                  <Identity user={u} />
                  {/* The harmless answer comes first and wider, away from the one that shuts out. */}
                  <View style={{ flexDirection: 'row', gap: 12 }}>
                    <View style={{ flex: 2 }}>
                      <Button
                        small
                        label="Valider"
                        accessibilityLabel={`Valider ${u.name}`}
                        onPress={() => setStatus(u, 'active')}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Button
                        small
                        kind="danger"
                        label="Refuser"
                        accessibilityLabel={`Refuser ${u.name}`}
                        onPress={() => setStatus(u, 'disabled')}
                      />
                    </View>
                  </View>
                </View>
              </Row>
            ))}
          </List>
        </Section>
      )}

      <Section title="Comptes">
        <Columns gap={12}>
          <View style={{ gap: 16 }}>
            <Choice
              value={role}
              onChange={setRole}
              options={[
                { value: 'all', label: 'Tous', count: accounts.length },
                { value: 'student', label: 'Étudiants', count: count('student') },
                { value: 'professor', label: 'Enseignants', count: count('professor') },
              ]}
            />
            <Field
              label="Rechercher un nom ou un matricule"
              value={query}
              onChangeText={setQuery}
              onClear={() => setQuery('')}
              autoCorrect={false}
              returnKeyType="search"
            />
          </View>
          <View style={{ gap: 16 }}>
            {shown.length === 0 && <Txt>Aucun compte ne correspond.</Txt>}
            {shown.length > 0 && (
              <List>
                {visible.map((u, i) => (
                  <Row key={u.id} first={i === 0}>
                    <Identity user={u} />
                    {u.id !== myId && (
                      <Button
                        small
                        kind={u.status === 'active' ? 'quiet' : 'secondary'}
                        label={u.status === 'active' ? 'Désactiver' : 'Réactiver'}
                        accessibilityLabel={`${u.status === 'active' ? 'Désactiver' : 'Réactiver'} ${u.name}`}
                        onPress={() => setStatus(u, u.status === 'active' ? 'disabled' : 'active')}
                      />
                    )}
                  </Row>
                ))}
              </List>
            )}
            {hidden > 0 && (
              <Button kind="secondary" label={`Afficher la suite (${hidden})`} onPress={showMore} />
            )}
          </View>
        </Columns>
      </Section>
    </Screen>
  );
}

function Identity({ user }: { user: User }) {
  return (
    <View style={{ flexGrow: 1, flexShrink: 1 }}>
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
