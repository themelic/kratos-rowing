export const MASTER_CATEGORIES = ['Open', 'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'] as const;

export function getMasterCategory(birthYear: number, referenceYear = new Date().getFullYear()): string {
  const age = referenceYear - birthYear;
  if (age < 27) return 'Open';
  if (age <= 35) return 'A';
  if (age <= 42) return 'B';
  if (age <= 49) return 'C';
  if (age <= 54) return 'D';
  if (age <= 59) return 'E';
  if (age <= 64) return 'F';
  if (age <= 69) return 'G';
  if (age <= 74) return 'H';
  if (age <= 79) return 'I';
  if (age <= 82) return 'J';
  if (age <= 85) return 'K';
  if (age <= 88) return 'L';
  return 'M';
}

// World Rowing Masters 1x (Tek Çifte) 1000m Referans Üstel Katsayıları (27 yaş tabanlı)
const WRM_1X_PARAMS = {
  M: { a: 0.72, b: 0.0565, c: 3.31 }, // Erkek 1x
  F: { a: 0.81, b: 0.0565, c: 3.72 }, // Kadın 1x
};

export function calculateHandicappedSeconds(
  rawSeconds: number,
  distance: 1000 | 2000 | 3000 | 5000,
  birthYear: number,
  gender: 'M' | 'F',
  workoutYear = new Date().getFullYear()
): number {
  const age = workoutYear - birthYear;
  if (age < 27) return Number(rawSeconds.toFixed(2));

  const { a, b, c } = WRM_1X_PARAMS[gender];
  const base1000mHandicap = Math.max(0, a * Math.exp(b * age) - c);
  const multiplier = distance / 1000;
  const totalHandicap = base1000mHandicap * multiplier;

  return Number(Math.max(0, rawSeconds - totalHandicap).toFixed(2));
}

// "dk:sn.salise" (örn: "07:15.4" veya "7:15") -> toplam saniye
export function parseTimeToSeconds(timeStr: string): number | null {
  const clean = timeStr.trim();
  const match = clean.match(/^(\d{1,2}):(\d{2})(?:\.(\d{1,2}))?$/);
  if (!match) return null;

  const mins = parseInt(match[1], 10);
  const secs = parseInt(match[2], 10);
  const tenths = match[3] ? parseFloat(`0.${match[3]}`) : 0;

  if (secs >= 60) return null;
  return Number((mins * 60 + secs + tenths).toFixed(2));
}

// toplam saniye -> "dk:sn.s"
export function formatSecondsToTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = (totalSeconds % 60).toFixed(1).padStart(4, '0');
  return `${String(mins).padStart(2, '0')}:${secs}`;
}

// YYYY-MM-DD -> gg/aa/yyyy
export function formatDateTR(isoDate: string): string {
  if (!isoDate) return '';
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}
