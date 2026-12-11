import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';
import type { TemperatureLog } from '../types/iot';

const CSV_COLUMNS = ['created_at', 'temperature', 'humidity', 'relay_status', 'alert_status'];

function escapeCsvCell(value: string | number | boolean): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function formatCsv(rows: TemperatureLog[]): string {
  const lines = [CSV_COLUMNS.join(',')];
  for (const row of rows) {
    lines.push(
      [row.created_at, row.temperature, row.humidity, row.relay_status, row.alert_status]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

function createFilename(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `riwayat-suhu-${year}${month}${day}.csv`;
}

export async function exportHistoryCsv(rows: TemperatureLog[]): Promise<void> {
  if (!rows.length) throw new Error('Tidak ada data untuk diekspor pada filter ini.');

  const filename = createFilename();
  const csv = formatCsv(rows);

  if (Platform.OS === 'web') {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    return;
  }

  if (!FileSystem.cacheDirectory) {
    throw new Error('Folder sementara tidak tersedia di perangkat ini.');
  }
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Fitur berbagi file tidak tersedia di perangkat ini.');
  }

  const fileUri = `${FileSystem.cacheDirectory}${filename}`;
  await FileSystem.writeAsStringAsync(fileUri, csv);
  await Sharing.shareAsync(fileUri, {
    mimeType: 'text/csv',
    dialogTitle: 'Bagikan riwayat suhu',
    UTI: 'public.comma-separated-values-text',
  });
}
