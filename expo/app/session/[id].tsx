import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { SessionDetailScreen } from '../../src/features/sessions/SessionDetailScreen';

export default function SessionDetailRoute() {
  const params = useLocalSearchParams<{ id?: string | string[] }>();
  const id = Array.isArray(params.id) ? params.id[0] : params.id ?? '';
  return <SessionDetailScreen id={id} />;
}
