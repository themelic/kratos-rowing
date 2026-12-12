import { Workout } from '@/lib/supabase';
import { formatDateTR, formatSecondsToTime } from './wrm';

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportWorkoutsJSON(workouts: Workout[]) {
  const formatted = workouts.map((w) => ({
    sporcu: w.profiles?.full_name || '',
    dogum_yili: w.profiles?.birth_year || '',
    cinsiyet: w.profiles?.gender || '',
    kategori: w.master_category,
    tarih: formatDateTR(w.workout_date),
    mesafe_m: w.distance,
    ham_sure: formatSecondsToTime(w.raw_seconds),
    ham_saniye: w.raw_seconds,
    handikapli_sure: formatSecondsToTime(w.handicapped_seconds),
    handikapli_saniye: w.handicapped_seconds,
    pace: formatSecondsToTime(w.pace_seconds),
    tempo_spm: w.stroke_rate,
    nabiz_bpm: w.heart_rate,
    poc_url: w.poc_image_url  || 'Yok',
  }));

  triggerDownload(JSON.stringify(formatted, null, 2), `kratos-kayitlar-${Date.now()}.json`, 'application/json');
}

export function exportWorkoutsCSV(workouts: Workout[]) {
  const headers = [
    'Sporcu', 'Dogum Yili', 'Cinsiyet', 'Kategori', 'Tarih',
    'Mesafe (m)', 'Ham Sure', 'Ham Saniye', 'Handikapli Sure',
    'Handikapli Saniye', 'Pace', 'Tempo', 'Nabiz', 'PoC URL'
  ];

  
  // Türkçe Excel uyumu için ondalık noktaları virgüle çevirir
  const formatNumTR = (n: number) => String(n).replace('.', ',');

  const rows = workouts.map((w) => [
    `"${(w.profiles?.full_name || '').replace(/"/g, '""')}"`,
    w.profiles?.birth_year || '',
    w.profiles?.gender || '',
    w.master_category,
    formatDateTR(w.workout_date),
    w.distance,
    formatSecondsToTime(w.raw_seconds),
    formatNumTR(w.raw_seconds),
    formatSecondsToTime(w.handicapped_seconds),
    formatNumTR(w.handicapped_seconds),
    formatSecondsToTime(w.pace_seconds),
    w.stroke_rate,
    w.heart_rate,
    w.poc_image_url || 'Yok',
  ].join(';'));

  // sep=; satırı hem Türkçe hem İngilizce Excel'e ayraç olarak noktalı virgül kullanmasını söyler
  const csvContent = '\uFEFFsep=;\n' + [headers.join(';'), ...rows].join('\n');
  triggerDownload(csvContent, `kratos-kayitlar-${Date.now()}.csv`, 'text/csv;charset=utf-8;');
}
