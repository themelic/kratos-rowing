'use client';

import { Workout } from '@/lib/supabase';
import { formatDateTR, formatSecondsToTime } from '@/utils/wrm';

export default function ProgressChart({ workouts, useHandicap }: { workouts: Workout[]; useHandicap: boolean }) {
  const recent = [...workouts]
    .sort((a, b) => a.workout_date.localeCompare(b.workout_date))
    .slice(-10);

  if (recent.length < 2) {
    return <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>Grafik için seçili mesafede en az 2 kayıt gerekir.</p>;
  }

  const values = recent.map((w) => (useHandicap ? w.handicapped_seconds : w.raw_seconds));
  const minVal = Math.min(...values) - 2;
  const maxVal = Math.max(...values) + 2;
  const range = maxVal - minVal || 1;

  const width = 600;
  const height = 180;
  const pad = 28;

  const points = recent.map((w, i) => {
    const val = useHandicap ? w.handicapped_seconds : w.raw_seconds;
    const x = pad + (i / (recent.length - 1)) * (width - pad * 2);
    const y = height - pad - ((val - minVal) / range) * (height - pad * 2);
    return { x, y, val, date: formatDateTR(w.workout_date) };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div style={{ overflowX: 'auto' }}>
      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', maxHeight: '210px' }}>
        <polyline fill="none" stroke="var(--sea-blue)" strokeWidth="3" points={polyline} />
        {points.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.y} r="4.5" fill="var(--kratos-red)" />
            <text x={p.x} y={p.y - 9} textAnchor="middle" fontSize="10" fill="var(--navy-primary)" fontWeight="bold">
              {formatSecondsToTime(p.val)}
            </text>
            <text x={p.x} y={height - 6} textAnchor="middle" fontSize="9" fill="var(--text-muted)">
              {p.date.slice(0, 5)}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}
