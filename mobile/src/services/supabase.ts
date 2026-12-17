import { getDemoHistoryLogs, getDemoMonitorSeries } from './demoSimulator';
import { useIotStore } from '../store/useIotStore';
import type { AlertStatus, ChartDataPoint, MonitorTimeRange, TemperatureLog } from '../types/iot';

export type HistoryDateRange = 'today' | '7days' | 'custom';
export type HistoryStatusFilter = 'ALL' | AlertStatus;

export interface HistoryFilters {
  dateRange: HistoryDateRange;
  status: HistoryStatusFilter;
  startDate: string;
  endDate: string;
}

export interface HistoryPage {
  rows: TemperatureLog[];
  total: number;
}

export const HISTORY_PAGE_SIZE = 20;
const EXPORT_PAGE_SIZE = 1000;
const SELECT_COLUMNS = 'id,created_at,temperature,humidity,relay_status,alert_status';

function buildSupabaseHeaders(
  key: string,
  extra: Record<string, string> = {}
): Record<string, string> {
  const headers: Record<string, string> = {
    apikey: key,
    Accept: 'application/json',
    ...extra,
  };
  if (!key.startsWith('sb_publishable_')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

function getSupabaseConfig() {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim().replace(/\/+$/, '');
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key || url.includes('your-project-ref') || key.includes('your-supabase-anon-key')) {
    throw new Error('Atur EXPO_PUBLIC_SUPABASE_URL dan EXPO_PUBLIC_SUPABASE_ANON_KEY di mobile/.env.');
  }

  return { url, key };
}

function parseCalendarDate(value: string, label: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${label} harus menggunakan format YYYY-MM-DD.`);
  }

  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    throw new Error(`${label} bukan tanggal yang valid.`);
  }
  return date;
}

function getDateBounds(filters: HistoryFilters): { from: Date; until: Date } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  if (filters.dateRange === 'today') return { from: today, until: tomorrow };

  if (filters.dateRange === '7days') {
    const from = new Date(today);
    from.setDate(from.getDate() - 6);
    return { from, until: tomorrow };
  }

  const from = parseCalendarDate(filters.startDate, 'Tanggal mulai');
  const through = parseCalendarDate(filters.endDate, 'Tanggal akhir');
  if (from > through) throw new Error('Tanggal mulai tidak boleh setelah tanggal akhir.');

  const until = new Date(through);
  until.setDate(until.getDate() + 1);
  return { from, until };
}

function buildQuery(filters: HistoryFilters, limit: number, offset: number): string {
  const { from, until } = getDateBounds(filters);
  const params = [
    `select=${SELECT_COLUMNS}`,
    `and=${encodeURIComponent(`(created_at.gte.${from.toISOString()},created_at.lt.${until.toISOString()})`)}`,
    'order=created_at.desc,id.desc',
    `limit=${limit}`,
    `offset=${offset}`,
  ];
  if (filters.status !== 'ALL') {
    params.push(`alert_status=eq.${encodeURIComponent(filters.status)}`);
  }
  return params.join('&');
}

async function requestPage(
  filters: HistoryFilters,
  offset: number,
  limit: number,
  includeCount: boolean
): Promise<HistoryPage> {
  const { url, key } = getSupabaseConfig();
  const query = buildQuery(filters, limit, offset);
  const response = await fetch(`${url}/rest/v1/temperature_logs?${query}`, {
    headers: buildSupabaseHeaders(key, includeCount ? { Prefer: 'count=exact' } : {}),
  });

  if (!response.ok) {
    const detail = (await response.text()).trim();
    throw new Error(detail || `Supabase mengembalikan HTTP ${response.status}.`);
  }

  const rows = (await response.json()) as TemperatureLog[];
  const contentRange = response.headers.get('content-range');
  const countMatch = contentRange?.match(/\/(\d+)$/);
  const total = countMatch
    ? Number(countMatch[1])
    : offset + rows.length + (rows.length === limit ? 1 : 0);
  return { rows, total };
}

function filterDemoLogs(filters: HistoryFilters): TemperatureLog[] {
  const { from, until } = getDateBounds(filters);
  return getDemoHistoryLogs().filter((row) => {
    const ts = new Date(row.created_at).getTime();
    if (ts < from.getTime() || ts >= until.getTime()) return false;
    if (filters.status !== 'ALL' && row.alert_status !== filters.status) return false;
    return true;
  });
}

export function fetchHistoryPage(filters: HistoryFilters, offset = 0): Promise<HistoryPage> {
  if (useIotStore.getState().demoMode) {
    const all = filterDemoLogs(filters);
    return Promise.resolve({
      rows: all.slice(offset, offset + HISTORY_PAGE_SIZE),
      total: all.length,
    });
  }
  return requestPage(filters, offset, HISTORY_PAGE_SIZE, true);
}

export async function fetchAllHistoryLogs(filters: HistoryFilters): Promise<TemperatureLog[]> {
  if (useIotStore.getState().demoMode) {
    return filterDemoLogs(filters);
  }
  const rows: TemperatureLog[] = [];
  let offset = 0;

  while (true) {
    const page = await requestPage(filters, offset, EXPORT_PAGE_SIZE, false);
    rows.push(...page.rows);
    if (page.rows.length < EXPORT_PAGE_SIZE) return rows;
    offset += page.rows.length;
  }
}

const RANGE_MS: Record<MonitorTimeRange, number> = {
  '15m': 15 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '24h': 24 * 60 * 60 * 1000,
  '7d': 7 * 24 * 60 * 60 * 1000,
};

const MAX_CHART_POINTS = 40;

function downsamplePoints(points: ChartDataPoint[], maxPoints: number): ChartDataPoint[] {
  if (points.length <= maxPoints) return points;
  const step = (points.length - 1) / (maxPoints - 1);
  const result: ChartDataPoint[] = [];
  for (let i = 0; i < maxPoints; i++) {
    const idx = Math.min(points.length - 1, Math.round(i * step));
    result.push(points[idx]);
  }
  return result;
}

export async function fetchMonitorSeries(range: MonitorTimeRange): Promise<ChartDataPoint[]> {
  if (useIotStore.getState().demoMode) {
    return getDemoMonitorSeries(range);
  }
  const { url, key } = getSupabaseConfig();
  const since = new Date(Date.now() - RANGE_MS[range]);
  const query = [
    `select=${SELECT_COLUMNS}`,
    `created_at=gte.${encodeURIComponent(since.toISOString())}`,
    'order=created_at.asc,id.asc',
    'limit=1000',
  ].join('&');

  const response = await fetch(`${url}/rest/v1/temperature_logs?${query}`, {
    headers: buildSupabaseHeaders(key),
  });

  if (!response.ok) {
    const detail = (await response.text()).trim();
    throw new Error(detail || `Supabase mengembalikan HTTP ${response.status}.`);
  }

  const rows = (await response.json()) as TemperatureLog[];
  const mapped: ChartDataPoint[] = rows
    .map((row) => ({
      id: `log-${row.id}`,
      timestamp: new Date(row.created_at).getTime(),
      temperature: row.temperature,
      humidity: row.humidity,
      fanOn: Boolean(row.relay_status),
      alertStatus: row.alert_status,
    }))
    .filter((pt) => !Number.isNaN(pt.timestamp));

  return downsamplePoints(mapped, MAX_CHART_POINTS);
}
