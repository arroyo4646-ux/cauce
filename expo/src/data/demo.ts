import type { RangeKey, SessionDetail, Snapshot } from '../types';
import todayJson from '../../assets/demo/demo-today.json';
import sevenJson from '../../assets/demo/demo-7d.json';
import thirtyJson from '../../assets/demo/demo-30d.json';
import allJson from '../../assets/demo/demo-all.json';
import detailsJson from '../../assets/demo/demo-session-details.json';

const DEMO_SNAPSHOTS: Record<RangeKey, Snapshot> = {
  today: todayJson as unknown as Snapshot,
  '7d': sevenJson as unknown as Snapshot,
  '30d': thirtyJson as unknown as Snapshot,
  all: allJson as unknown as Snapshot,
};

const DEMO_DETAILS = detailsJson as unknown as Record<string, SessionDetail>;

export function getDemoSnapshot(range: RangeKey): Snapshot {
  return DEMO_SNAPSHOTS[range];
}

export function getDemoDetail(id: string): SessionDetail | null {
  return DEMO_DETAILS[id] ?? null;
}

export function getDemoDetails(): Record<string, SessionDetail> {
  return DEMO_DETAILS;
}

export const DEMO_IDS = Object.keys(DEMO_DETAILS);
