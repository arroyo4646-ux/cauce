import React from 'react';
import { Pressable, View } from 'react-native';
import { fmtPercent, fmtTime, fmtTokens } from '../../format';
import type { SessionSummary } from '../../types';
import { useTheme } from '../../useTheme';
import { AppText, ft, ModelOrb } from '../../components/Controls';

export interface SessionRowProps {
  session: SessionSummary;
  /** Live "en curso" signal: only true when the active session is trustworthy. */
  active: boolean;
  tz: string;
  onOpen: (id: string) => void;
}

/**
 * One session row inside a group's glass panel. Orb + title/meta + compact
 * tokens/cache column; hairlines between rows are rendered by the list.
 */
export const SessionRow = React.memo(function SessionRow({ session, active, tz, onOpen }: SessionRowProps) {
  const theme = useTheme();
  const title = session.title?.trim() || 'Sesión sin título';
  const projectName = session.project?.name || 'Sin proyecto';
  const modelName = session.model?.name || 'Modelo';
  const modelShort = session.model?.shortName || modelName;
  const isSub = session.isSubagent || !!session.parentID;
  const time = Number.isFinite(session.updatedAt) ? fmtTime(session.updatedAt, tz) : '—';
  const meta = `${projectName} · ${modelShort} · ${time}`;
  const tokens = fmtTokens(session.totalTokens);
  const cache = fmtPercent(session.cacheHitRate, 0);

  return (
    <Pressable
      onPress={() => onOpen(session.id)}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${projectName}, ${modelName}, ${cache} de caché, ${tokens}.`}
      accessibilityHint="Abre el detalle de la sesión"
      testID={`session-row-${session.id}`}
      style={({ pressed }) => [
        {
          minHeight: 66,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 11,
          paddingVertical: 10,
          opacity: pressed ? 0.72 : 1,
        },
      ]}
    >
      <ModelOrb modelID={session.model?.id ?? ''} providerID={session.model?.providerID} size={34} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText style={[ft('semibold', 15.5, 20), { color: theme.ink }]} numberOfLines={2}>
          {title}
        </AppText>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2, minWidth: 0 }}>
          {active ? (
            <View
              style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: theme.coral }}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
          ) : null}
          <AppText style={[ft('medium', 12.5, 17), { color: theme.muted, flexShrink: 1 }]} numberOfLines={1}>
            {meta}
          </AppText>
          {isSub ? (
            <View style={{ backgroundColor: theme.panelFill, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 1 }}>
              <AppText style={[ft('semibold', 10.5, 14), { color: theme.muted }]} numberOfLines={1}>
                subagente
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
      <View style={{ alignItems: 'flex-end', minWidth: 66, flexShrink: 0 }}>
        <AppText style={[ft('bold', 15.5, 20), { color: theme.ink }]} numberOfLines={1}>
          {tokens}
        </AppText>
        <AppText style={[ft('medium', 12, 16), { color: theme.muted, marginTop: 2 }]} numberOfLines={1}>
          {`caché ${cache}`}
        </AppText>
      </View>
    </Pressable>
  );
});
