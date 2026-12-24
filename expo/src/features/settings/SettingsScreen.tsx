import React, { useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../useTheme';
import { connectionLabel, useCauce } from '../../store/CauceProvider';
import {
  AppText,
  DemoPill,
  ft,
  Hairline,
  InsetButton,
  PulseDot,
  ScreenHeader,
} from '../../components/Controls';
import { Panel } from '../../components/Controls';
import { ConnectionSheet, type ConnectionMode } from '../onboarding/ConnectionSheet';
import { hapticError, hapticLight, hapticSelection, hapticSuccess } from '../../haptics';
import type { AppearanceMode, ConnectionStatus } from '../../types';
import { clamp } from '../../format';

const REPO_URL = 'https://github.com/arroyo4646-ux/cauce';

function statusColor(theme: ReturnType<typeof useTheme>, status: ConnectionStatus): string {
  switch (status.kind) {
    case 'online':
      return theme.aqua;
    case 'checking':
      return theme.amber;
    case 'offline':
      return theme.coral;
    case 'demo':
      return theme.teal;
    default:
      return theme.muted;
  }
}

function statusDetail(status: ConnectionStatus, serverUrl: string, isDemo: boolean): string {
  switch (status.kind) {
    case 'demo':
      return 'Datos sintéticos incluidos en la app';
    case 'checking':
      return 'Contactando con el bridge…';
    case 'online':
      return serverUrl || 'Bridge local';
    case 'offline':
      return status.message;
    default:
      return serverUrl || 'Sin servidor configurado';
  }
}

function SettingsSection({ title, children }: { title: string; children: React.ReactNode }) {
  const theme = useTheme();
  return (
    <View style={{ marginTop: 20 }}>
      <AppText
        style={[ft('semibold', 13.5, 18), { color: theme.muted, marginLeft: 4, marginBottom: 8 }]}
        accessibilityRole="header"
      >
        {title}
      </AppText>
      <Panel corner={26} contentStyle={{ paddingHorizontal: 16, paddingVertical: 2 }}>
        {children}
      </Panel>
    </View>
  );
}

function Row({
  label,
  caption,
  right,
  last = false,
  vertical = false,
  children,
}: {
  label: string;
  caption?: string;
  right?: React.ReactNode;
  last?: boolean;
  vertical?: boolean;
  children?: React.ReactNode;
}) {
  const theme = useTheme();
  return (
    <>
      <View
        style={[
          styles.row,
          vertical ? { flexDirection: 'column', alignItems: 'stretch', gap: 10 } : null,
        ]}
      >
        <View style={{ flex: 1, minWidth: 0 }}>
          <AppText style={[ft('semibold', 15.5, 21), { color: theme.ink }]}>{label}</AppText>
          {caption ? (
            <AppText style={[ft('regular', 12.5, 17), { color: theme.muted, marginTop: 2 }]}>
              {caption}
            </AppText>
          ) : null}
        </View>
        {right}
      </View>
      {children}
      {!last ? <Hairline /> : null}
    </>
  );
}

function ActionRow({ children, last = false }: { children: React.ReactNode; last?: boolean }) {
  return (
    <>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }}>{children}</View>
      {!last ? <Hairline /> : null}
    </>
  );
}

const REFRESH_OPTIONS: { value: number; label: string }[] = [
  { value: 5, label: '5 s' },
  { value: 15, label: '15 s' },
  { value: 30, label: '30 s' },
  { value: 0, label: 'Manual' },
];

const THEME_OPTIONS: { value: AppearanceMode; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'dark', label: 'Marea' },
  { value: 'light', label: 'Amanecer' },
];

export function SettingsScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const {
    isDemo,
    serverUrl,
    connectionStatus,
    refreshSeconds,
    appearance,
    hapticsEnabled,
    monthlyGoalMillions,
    enterDemo,
    pingLive,
    setAppearance,
    setMonthlyGoal,
    setRefreshSeconds,
    setHapticsEnabled,
    showIntro,
    resetToOnboarding,
  } = useCauce();

  const [sheetVisible, setSheetVisible] = useState(false);
  const [sheetMode, setSheetMode] = useState<ConnectionMode>('edit');
  const checking = connectionStatus.kind === 'checking';
  const statusTone = statusColor(theme, connectionStatus);

  const openConnection = (mode: ConnectionMode) => {
    hapticLight(hapticsEnabled);
    setSheetMode(mode);
    setSheetVisible(true);
  };

  const onToggleDemo = (next: boolean) => {
    hapticSelection(hapticsEnabled);
    if (next) {
      void enterDemo();
    } else {
      setSheetMode('edit');
      setSheetVisible(true);
    }
  };

  const onPing = async () => {
    if (isDemo || checking) return;
    hapticLight(hapticsEnabled);
    await pingLive(true);
  };

  const onSubmitGoal = (next: number) => {
    const clamped = clamp(next, 100, 3000);
    if (clamped === monthlyGoalMillions) return;
    hapticSelection(hapticsEnabled);
    setMonthlyGoal(clamped);
  };

  const onAppearance = (mode: AppearanceMode) => {
    if (mode === appearance) return;
    hapticSelection(hapticsEnabled);
    setAppearance(mode);
  };

  const onRefresh = (seconds: number) => {
    if (seconds === refreshSeconds) return;
    hapticSelection(hapticsEnabled);
    setRefreshSeconds(seconds);
  };

  const onReset = () => {
    Alert.alert(
      '¿Volver a la introducción?',
      'Se borrarán los datos en memoria y volverás a la pantalla de bienvenida. El servidor y el token guardados se conservarán para la próxima conexión.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Volver a la introducción',
          style: 'destructive',
          onPress: () => {
            hapticSuccess(hapticsEnabled);
            resetToOnboarding();
          },
        },
      ],
    );
  };

  const onOpenRepo = () => {
    hapticLight(hapticsEnabled);
    void Linking.openURL(REPO_URL).catch(() => {
      hapticError(hapticsEnabled);
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 10) + 112 }}
      >
        <View style={{ width: '100%', maxWidth: 660, alignSelf: 'center' }}>
          <ScreenHeader
            title="Ajustes"
            subtitle="Cauce en tu red local"
            showDemo={isDemo}
            topInset={insets.top}
          />

          <View style={{ paddingHorizontal: 20 }}>
            <SettingsSection title="Conexión">
              <Row
                label={connectionLabel(connectionStatus)}
                caption={statusDetail(connectionStatus, serverUrl, isDemo)}
                right={
                  <View style={[styles.statusBadge, { backgroundColor: theme.panelFill, borderColor: theme.line }]}>
                    {connectionStatus.kind === 'checking' ? (
                      <Ionicons name="sync-outline" size={13} color={statusTone} />
                    ) : (
                      <PulseDot
                        color={statusTone}
                        active={connectionStatus.kind === 'online'}
                        size={7}
                      />
                    )}
                    <AppText style={[ft('semibold', 12.5), { color: statusTone }]} numberOfLines={1}>
                      {connectionStatus.kind === 'demo'
                        ? 'Ejemplo'
                        : connectionStatus.kind === 'online'
                          ? 'Conectado'
                          : connectionStatus.kind === 'checking'
                            ? 'Comprobando'
                            : connectionStatus.kind === 'offline'
                              ? 'Sin conexión'
                              : 'Sin comprobar'}
                    </AppText>
                  </View>
                }
              />
              <Row
                label="Servidor"
                caption="Dirección del bridge"
                right={
                  <AppText
                    style={[ft('semibold', 13.5), { color: theme.ink, maxWidth: 170, textAlign: 'right' }]}
                    numberOfLines={1}
                    ellipsizeMode="middle"
                  >
                    {serverUrl || 'Ninguno'}
                  </AppText>
                }
              />
              <Row
                label="Usar datos de ejemplo"
                caption="No requiere conexión ni red"
                right={
                  <Switch
                    value={isDemo}
                    onValueChange={onToggleDemo}
                    trackColor={{ false: theme.track, true: theme.teal }}
                    ios_backgroundColor={theme.track}
                    thumbColor={theme.isDark ? '#F4FBF7' : '#FFFFFF'}
                    accessibilityLabel="Usar datos de ejemplo"
                    testID="settings-demo-switch"
                  />
                }
              />
              <Row
                label="Actualizar cada"
                caption="Solo se aplica al modo en vivo"
                vertical
              >
                <View
                  style={[
                    styles.segmented,
                    { backgroundColor: theme.panelFill, borderColor: theme.line },
                  ]}
                >
                  {REFRESH_OPTIONS.map((option) => {
                    const selected = option.value === refreshSeconds;
                    return (
                      <Pressable
                        key={option.value}
                        onPress={() => onRefresh(option.value)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Actualizar cada ${option.label}`}
                        style={[
                          styles.segment,
                          selected
                            ? { backgroundColor: theme.coralSoft, borderColor: theme.coral }
                            : { borderColor: 'transparent' },
                        ]}
                      >
                        <AppText
                          style={[ft('semibold', 13.5), { color: selected ? theme.ink : theme.muted }]}
                          numberOfLines={1}
                        >
                          {option.label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </Row>
              <ActionRow last>
                <InsetButton
                  title={checking ? 'Comprobando…' : 'Comprobar'}
                  accessibilityLabel="Comprobar conexión ahora"
                  icon="refresh-outline"
                  onPress={() => void onPing()}
                  disabled={isDemo || checking}
                  style={{ flex: 1 }}
                  testID="settings-ping"
                />
                <InsetButton
                  title="Editar conexión"
                  icon="link-outline"
                  onPress={() => openConnection('edit')}
                  style={{ flex: 1 }}
                  testID="settings-edit"
                />
              </ActionRow>
              {isDemo ? (
                <AppText style={[ft('regular', 12.5, 17), { color: theme.muted, paddingBottom: 12 }]}>
                  Los datos de ejemplo no necesitan conexión. Para usar tu OpenCode en vivo, pulsa «Editar conexión».
                </AppText>
              ) : null}
            </SettingsSection>

            <SettingsSection title="Objetivo">
              <Row
                label="Objetivo mensual"
                caption="Tope de tokens al mes"
                right={
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Pressable
                      onPress={() => onSubmitGoal(monthlyGoalMillions - 100)}
                      disabled={monthlyGoalMillions <= 100}
                      accessibilityRole="button"
                      accessibilityLabel="Bajar objetivo"
                      hitSlop={4}
                      style={({ pressed }) => [
                        styles.stepButton,
                        {
                          backgroundColor: theme.panelFill,
                          borderColor: theme.line,
                          opacity: monthlyGoalMillions <= 100 ? 0.35 : pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Ionicons name="remove" size={20} color={theme.ink} />
                    </Pressable>
                    <AppText
                      style={[ft('heavy', 21, 26), { color: theme.ink, minWidth: 72, textAlign: 'center' }]}
                      numberOfLines={1}
                      accessibilityLabel={`${monthlyGoalMillions} millones de tokens`}
                    >
                      {monthlyGoalMillions} M
                    </AppText>
                    <Pressable
                      onPress={() => onSubmitGoal(monthlyGoalMillions + 100)}
                      disabled={monthlyGoalMillions >= 3000}
                      accessibilityRole="button"
                      accessibilityLabel="Subir objetivo"
                      hitSlop={4}
                      style={({ pressed }) => [
                        styles.stepButton,
                        {
                          backgroundColor: theme.panelFill,
                          borderColor: theme.line,
                          opacity: monthlyGoalMillions >= 3000 ? 0.35 : pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Ionicons name="add" size={20} color={theme.ink} />
                    </Pressable>
                  </View>
                }
              />
              <AppText style={[ft('regular', 12.5, 17), { color: theme.muted, paddingBottom: 12 }]}>
                Se usa para la Marea del mes en Análisis. Pasos de 100 M, entre 100 M y 3.000 M.
              </AppText>
            </SettingsSection>

            <SettingsSection title="Apariencia">
              <Row label="Tema" caption="Marea, Amanecer o el del sistema" vertical last>
                <View
                  style={[
                    styles.segmented,
                    { backgroundColor: theme.panelFill, borderColor: theme.line },
                  ]}
                >
                  {THEME_OPTIONS.map((option) => {
                    const selected = option.value === appearance;
                    return (
                      <Pressable
                        key={option.value}
                        onPress={() => onAppearance(option.value)}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`Tema ${option.label}`}
                        style={[
                          styles.segment,
                          selected
                            ? { backgroundColor: theme.coralSoft, borderColor: theme.coral }
                            : { borderColor: 'transparent' },
                        ]}
                      >
                        <AppText
                          style={[ft('semibold', 13.5), { color: selected ? theme.ink : theme.muted }]}
                          numberOfLines={1}
                        >
                          {option.label}
                        </AppText>
                      </Pressable>
                    );
                  })}
                </View>
              </Row>
            </SettingsSection>

            <SettingsSection title="Interacción">
              <Row
                label="Respuesta háptica"
                caption="Vibración suave al tocar y arrastrar"
                right={
                  <Switch
                    value={hapticsEnabled}
                    onValueChange={(v) => {
                      hapticSelection(hapticsEnabled);
                      setHapticsEnabled(v);
                    }}
                    trackColor={{ false: theme.track, true: theme.aqua }}
                    ios_backgroundColor={theme.track}
                    thumbColor={theme.isDark ? '#F4FBF7' : '#FFFFFF'}
                    accessibilityLabel="Respuesta háptica"
                  />
                }
              />
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 12 }}>
                <Ionicons name="accessibility-outline" size={17} color={theme.aqua} style={{ marginTop: 1 }} />
                <AppText style={[ft('regular', 12.5, 18), { color: theme.muted, flex: 1 }]}>
                  Si tu iPhone o Android tiene activado «Reducir movimiento», Cauce detiene las animaciones y los gráficos
                  se muestran estáticos.
                </AppText>
              </View>
            </SettingsSection>

            <SettingsSection title="Privacidad">
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingVertical: 14 }}>
                <Ionicons name="shield-checkmark-outline" size={20} color={theme.aqua} style={{ marginTop: 1 }} />
                <AppText style={[ft('regular', 13.5, 20), { color: theme.muted, flex: 1 }]}>
                  Cauce lee tu base de datos de OpenCode en modo solo lectura. Los prompts y el contenido de los mensajes
                  nunca salen de tu equipo. Los datos viajan solo por tu red local; el token se guarda en el almacén
                  seguro del dispositivo.
                </AppText>
              </View>
            </SettingsSection>

            <SettingsSection title="Acerca de">
              <Row
                label="Cauce"
                caption="Monitor de OpenCode para iOS y Android"
                right={
                  <AppText style={[ft('semibold', 13.5), { color: theme.muted }]}>Versión 1.0</AppText>
                }
              />
              <ActionRow>
                <Pressable
                  onPress={onOpenRepo}
                  accessibilityRole="link"
                  accessibilityLabel="Abrir el repositorio de Cauce en GitHub"
                  style={({ pressed }) => [
                    styles.linkRow,
                    { opacity: pressed ? 0.7 : 1 },
                  ]}
                >
                  <Ionicons name="logo-github" size={19} color={theme.ink} />
                  <View style={{ flex: 1 }}>
                    <AppText style={[ft('semibold', 15), { color: theme.ink }]}>Repositorio en GitHub</AppText>
                    <AppText style={[ft('regular', 12.5), { color: theme.muted, marginTop: 1 }]} numberOfLines={1}>
                      github.com/arroyo4646-ux/cauce
                    </AppText>
                  </View>
                  <Ionicons name="open-outline" size={17} color={theme.muted} />
                </Pressable>
              </ActionRow>
              <ActionRow>
                <InsetButton
                  title="Ver la introducción"
                  icon="book-outline"
                  onPress={() => {
                    hapticLight(hapticsEnabled);
                    showIntro();
                  }}
                  style={{ flex: 1 }}
                />
              </ActionRow>
              <Row
                label="Volver a la introducción"
                caption="Borra los datos en memoria y vuelve a la bienvenida"
                last
                right={
                  <Pressable
                    onPress={onReset}
                    accessibilityRole="button"
                    accessibilityLabel="Volver a la introducción"
                    hitSlop={8}
                    style={({ pressed }) => [
                      styles.resetButton,
                      { borderColor: theme.line, backgroundColor: theme.panelFill, opacity: pressed ? 0.7 : 1 },
                    ]}
                  >
                    <Ionicons name="refresh-outline" size={17} color={theme.coral} />
                  </Pressable>
                }
              />
            </SettingsSection>

            <View style={{ alignItems: 'center', marginTop: 22, gap: 4 }}>
              {isDemo ? <DemoPill compact /> : null}
              <AppText style={[ft('medium', 12), { color: theme.muted, textAlign: 'center' }]}>
                Hecho con OpenCode V2 · datos bajo tu control
              </AppText>
            </View>
          </View>
        </View>
      </ScrollView>

      <ConnectionSheet visible={sheetVisible} mode={sheetMode} onClose={() => setSheetVisible(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 58,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusBadge: {
    minHeight: 30,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  segmented: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    padding: 4,
    borderRadius: 18,
    borderWidth: 1,
  },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  stepButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkRow: {
    flex: 1,
    minHeight: 50,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 4,
  },
  resetButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
