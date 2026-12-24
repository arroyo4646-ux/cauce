import React, { useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { useTheme } from '../../useTheme';
import { useCauce } from '../../store/CauceProvider';
import { AppText, BrandMark, ft, GlassButton, PrimaryButton } from '../../components/Controls';
import { GlassPanel } from '../../components/Glass';
import { normalizeBaseUrl } from '../../data/api';
import { hapticError, hapticSuccess, hapticWarning } from '../../haptics';

export type ConnectionMode = 'onboarding' | 'edit';

export function ConnectionSheet({
  visible,
  mode,
  onClose,
}: {
  visible: boolean;
  mode: ConnectionMode;
  onClose: () => void;
}) {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const { serverUrl, currentToken, connectLive, hapticsEnabled } = useCauce();
  const [url, setUrl] = useState('');
  const [token, setToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState<'url' | 'token' | null>(null);
  const tokenRef = useRef<React.ComponentRef<typeof TextInput>>(null);
  const urlRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  // Reset the form whenever the sheet opens or the saved server changes.
  const seed = visible ? serverUrl : null;
  const [prevSeed, setPrevSeed] = useState<string | null>(null);
  if (seed !== prevSeed) {
    setPrevSeed(seed);
    if (seed !== null) {
      setUrl(serverUrl || 'http://192.168.1.42:8787');
      setToken(currentToken() || '');
      setError(null);
      setBusy(false);
      setFocused(null);
    }
  }

  const close = () => {
    if (busy) return;
    onClose();
  };

  const submit = async () => {
    if (busy) return;
    const normalized = normalizeBaseUrl(url);
    if (!normalized.url) {
      setError(normalized.error ?? 'La dirección no es válida.');
      hapticWarning(hapticsEnabled);
      return;
    }
    setError(null);
    setBusy(true);
    const failure = await connectLive(url, token);
    setBusy(false);
    if (failure) {
      setError(failure);
      hapticError(hapticsEnabled);
    } else {
      hapticSuccess(hapticsEnabled);
      onClose();
    }
  };

  const title = mode === 'onboarding' ? 'Conectar OpenCode' : 'Editar conexión';
  const primaryTitle = mode === 'onboarding' ? 'Probar y entrar' : 'Guardar y reconectar';

  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={close}>
      <View style={styles.modalRoot}>
        <Pressable
          style={[StyleSheet.absoluteFill, { backgroundColor: theme.scrim }]}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
        />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboard}
          pointerEvents="box-none"
        >
          <Animated.View
            entering={reduceMotion ? undefined : FadeInDown.duration(300)}
            style={{ width: '100%', maxWidth: 620, alignSelf: 'center', paddingHorizontal: 10 }}
          >
            <GlassPanel
              corner={30}
              opaqueFallback
              contentStyle={{ paddingHorizontal: 22, paddingTop: 12, paddingBottom: Math.max(insets.bottom, 18) + 8 }}
            >
              <View style={[styles.handle, { backgroundColor: theme.line }]} />
              <ScrollView
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
                contentContainerStyle={{ gap: 14 }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <BrandMark size={44} />
                  <View style={{ flex: 1 }}>
                    <AppText style={[ft('bold', 24, 29), { color: theme.ink, letterSpacing: -0.4 }]} accessibilityRole="header">
                      {title}
                    </AppText>
                    <AppText style={[ft('regular', 13.5, 19), { color: theme.muted, marginTop: 2 }]}>
                      {mode === 'onboarding'
                        ? 'Introduce la dirección del bridge que corre junto a OpenCode.'
                        : 'Cambia de bridge o actualiza el token de acceso.'}
                    </AppText>
                  </View>
                </View>

                <View style={{ gap: 7 }}>
                  <AppText style={[ft('semibold', 14), { color: theme.ink }]}>Dirección del bridge</AppText>
                  <View
                    style={[
                      styles.field,
                      {
                        backgroundColor: theme.inputFill,
                        borderColor: focused === 'url' ? theme.coral : theme.line,
                      },
                    ]}
                  >
                    <Ionicons name="git-network-outline" size={18} color={theme.aqua} />
                    <TextInput
                      ref={urlRef}
                      value={url}
                      onChangeText={(v) => {
                        setUrl(v);
                        if (error) setError(null);
                      }}
                      onFocus={() => setFocused('url')}
                      onBlur={() => setFocused(null)}
                      placeholder="http://192.168.1.42:8787"
                      placeholderTextColor={theme.faint}
                      style={[ft('medium', 16), styles.input, { color: theme.ink }]}
                      autoCapitalize="none"
                      autoCorrect={false}
                      keyboardType="url"
                      textContentType="URL"
                      returnKeyType="next"
                      onSubmitEditing={() => tokenRef.current?.focus()}
                      selectionColor={theme.coral}
                      accessibilityLabel="Dirección del bridge"
                      testID="connection-url"
                    />
                  </View>
                  <AppText style={[ft('regular', 12.5, 17), { color: theme.muted }]}>
                    Incluye el puerto, por ejemplo http://192.168.1.42:8787. Si omites http://, se añade por ti.
                  </AppText>
                </View>

                <View style={{ gap: 7 }}>
                  <AppText style={[ft('semibold', 14), { color: theme.ink }]}>Token (opcional)</AppText>
                  <View
                    style={[
                      styles.field,
                      {
                        backgroundColor: theme.inputFill,
                        borderColor: focused === 'token' ? theme.coral : theme.line,
                      },
                    ]}
                  >
                    <Ionicons name="key-outline" size={17} color={theme.amber} />
                    <TextInput
                      ref={tokenRef}
                      value={token}
                      onChangeText={(v) => {
                        setToken(v);
                        if (error) setError(null);
                      }}
                      onFocus={() => setFocused('token')}
                      onBlur={() => setFocused(null)}
                      placeholder="Solo si tu bridge usa CAUCE_TOKEN"
                      placeholderTextColor={theme.faint}
                      style={[ft('medium', 16), styles.input, { color: theme.ink }]}
                      autoCapitalize="none"
                      autoCorrect={false}
                      secureTextEntry
                      textContentType="password"
                      returnKeyType="go"
                      onSubmitEditing={() => void submit()}
                      selectionColor={theme.coral}
                      accessibilityLabel="Token de acceso (opcional)"
                      testID="connection-token"
                    />
                  </View>
                  <AppText style={[ft('regular', 12.5, 17), { color: theme.muted }]}>
                    {mode === 'edit'
                      ? 'Déjalo vacío si tu bridge no usa CAUCE_TOKEN. Se guarda en el almacén seguro del dispositivo.'
                      : 'Solo si tu bridge usa CAUCE_TOKEN. Se guarda en el almacén seguro del dispositivo.'}
                  </AppText>
                </View>

                {error ? (
                  <View
                    style={[styles.errorBox, { backgroundColor: theme.coralSoft, borderColor: theme.coral }]}
                    accessibilityRole="alert"
                    accessibilityLiveRegion="polite"
                  >
                    <Ionicons name="alert-circle-outline" size={18} color={theme.coral} />
                    <AppText style={[ft('medium', 13.5, 19), { color: theme.ink, flex: 1 }]}>{error}</AppText>
                  </View>
                ) : null}

                <View style={{ gap: 10, marginTop: 2 }}>
                  <PrimaryButton
                    title={primaryTitle}
                    onPress={() => void submit()}
                    loading={busy}
                    disabled={busy || url.trim().length === 0}
                    testID="connection-submit"
                  />
                  <GlassButton title={mode === 'onboarding' ? 'Volver' : 'Cancelar'} onPress={close} disabled={busy} />
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8 }}>
                  <Ionicons name="lock-closed-outline" size={15} color={theme.aqua} style={{ marginTop: 2 }} />
                  <AppText style={[ft('regular', 12.5, 17), { color: theme.muted, flex: 1 }]}>
                    La conexión viaja solo por tu red local; Cauce no envía nada a Internet.
                  </AppText>
                </View>
              </ScrollView>
            </GlassPanel>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  keyboard: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 10,
  },
  field: {
    minHeight: 52,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  input: {
    flex: 1,
    paddingVertical: 12,
  },
  errorBox: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
});
