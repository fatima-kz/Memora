import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/authStore';
import { isSupabaseConfigured } from '@/lib/supabase';
import { theme } from '@/theme/colors';

export function AuthScreen() {
  const signIn = useAuthStore((s) => s.signIn);
  const signUp = useAuthStore((s) => s.signUp);
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!email.trim() || !password) {
      setError('Enter your email and a password.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (mode === 'in') await signIn(email.trim(), password);
      else await signUp(email.trim(), password);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.container}>
        <View style={styles.brand}>
          <View style={styles.logo}>
            <Ionicons name="sparkles" size={34} color={theme.primary} />
          </View>
          <Text style={styles.title}>Memora</Text>
          <Text style={styles.tagline}>Talk to your life.</Text>
        </View>

        {!isSupabaseConfigured && (
          <View style={styles.warn}>
            <Text style={styles.warnText}>
              Supabase keys are missing. Add EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to your .env.
            </Text>
          </View>
        )}

        <View style={styles.card}>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            placeholderTextColor={theme.textFaint}
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <TextInput
            style={styles.input}
            value={password}
            onChangeText={setPassword}
            placeholder="Password"
            placeholderTextColor={theme.textFaint}
            secureTextEntry
            autoCapitalize="none"
          />
          {error && <Text style={styles.error}>{error}</Text>}
          <TouchableOpacity style={styles.btn} onPress={submit} disabled={loading}>
            {loading ? <ActivityIndicator color="#fff" /> : <Text style={styles.btnText}>{mode === 'in' ? 'Sign in' : 'Create account'}</Text>}
          </TouchableOpacity>
          <Pressable
            onPress={() => {
              setMode((m) => (m === 'in' ? 'up' : 'in'));
              setError(null);
            }}
          >
            <Text style={styles.switch}>
              {mode === 'in' ? 'New here? Create an account' : 'Have an account? Sign in'}
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  container: { flex: 1, padding: 24, justifyContent: 'center' },
  brand: { alignItems: 'center', marginBottom: 36 },
  logo: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: theme.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  title: { color: theme.text, fontSize: 30, fontWeight: '700' },
  tagline: { color: theme.textMuted, fontSize: 15, marginTop: 4 },
  warn: {
    backgroundColor: 'rgba(255,92,92,0.12)',
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
  },
  warnText: { color: theme.danger, fontSize: 13, lineHeight: 18 },
  card: { gap: 12 },
  input: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: theme.text,
    fontSize: 16,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  error: { color: theme.danger, fontSize: 13, paddingHorizontal: 4 },
  btn: {
    backgroundColor: theme.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 4,
  },
  btnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  switch: { color: theme.primary, fontSize: 14, textAlign: 'center', marginTop: 8, fontWeight: '600' },
});
