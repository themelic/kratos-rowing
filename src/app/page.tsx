'use client';

import { useEffect, useMemo, useState } from 'react';
import { supabase, Workout } from '@/lib/supabase';
import { formatDateTR, formatSecondsToTime, MASTER_CATEGORIES } from '@/utils/wrm';
import PocModal from '@/components/PocModal';

export default function LeaderboardPage() {
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [distance, setDistance] = useState<1000 | 2000 | 3000 | 5000>(2000);
  const [useHandicap, setUseHandicap] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [pocUrl, setPocUrl] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('workouts')
      .select('*, profiles(full_name, birth_year, gender)')
      .then(({ data }) => {
        if (data) setWorkouts(data as Workout[]);
      });
  }, []);

  // Seçili mesafede her sporcunun en iyi tek kaydını al
  const leaderboard = useMemo(() => {
    const filtered = workouts.filter(
      (w) => w.distance === distance && (categoryFilter === 'ALL' || w.master_category === categoryFilter)
    );

    const bestByAthlete = new Map<string, Workout>();
    for (const w of filtered) {
      const currentBest = bestByAthlete.get(w.user_id);
      const wScore = useHandicap ? w.handicapped_seconds : w.raw_seconds;
      const bestScore = currentBest ? (useHandicap ? currentBest.handicapped_seconds : currentBest.raw_seconds) : Infinity;

      if (wScore < bestScore) bestByAthlete.set(w.user_id, w);
    }

    return Array.from(bestByAthlete.values()).sort((a, b) =>
      useHandicap ? a.handicapped_seconds - b.handicapped_seconds : a.raw_seconds - b.raw_seconds
    );
  }, [workouts, distance, useHandicap, categoryFilter]);

  return (
    <div>
      <div className="card">
        <h1 style={{ fontSize: '1.35rem', color: 'var(--navy-primary)', marginBottom: '0.75rem' }}>
          Kulüp Liderlik Tablosu (1x)
        </h1>

        <div className="toolbar">
          <div className="tab-group">
            {([1000, 2000, 3000, 5000] as const).map((d) => (
              <button
                key={d}
                className={`btn btn-outline ${distance === d ? 'active' : ''}`}
                onClick={() => setDistance(d)}
              >
                {d}m
              </button>
            ))}
          </div>

          <div className="tab-group">
            <button
              className={`btn ${useHandicap ? 'btn-secondary' : 'btn-outline'}`}
              onClick={() => setUseHandicap(!useHandicap)}
            >
              {useHandicap ? 'WRM Handikaplı' : 'Handikapsız (Ham)'}
            </button>

            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="ALL">Tüm Kategoriler (A–M)</option>
              {MASTER_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>Kategori {cat}</option>
              ))}
            </select>
          </div>
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Sporcu</th>
                <th>Kat.</th>
                <th>Handikaplı</th>
                <th>Ham Süre</th>
                <th>Pace</th>
                <th>Tempo</th>
                <th>Tarih</th>
                <th>PoC</th>
              </tr>
            </thead>
            <tbody>
              {leaderboard.length === 0 ? (
                <tr><td colSpan={9} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>Kayıt bulunamadı.</td></tr>
              ) : (
                leaderboard.map((item, index) => (
                  <tr key={item.id}>
                    <td><strong>{index + 1}</strong></td>
                    <td>{item.profiles?.full_name}</td>
                    <td><span className="badge">{item.master_category}</span></td>
                    <td className={useHandicap ? 'highlight-time' : ''}>{formatSecondsToTime(item.handicapped_seconds)}</td>
                    <td className={!useHandicap ? 'highlight-time' : ''}>{formatSecondsToTime(item.raw_seconds)}</td>
                    <td>{formatSecondsToTime(item.pace_seconds)}</td>
                    <td>{item.stroke_rate} spm</td>
                    <td>{formatDateTR(item.workout_date)}</td>
                    <td>
                      {item.poc_image_url ? (
                        <button
                          className="btn btn-outline"
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                          onClick={() => setPocUrl(item.poc_image_url)}
                        >
                          Görsel
                        </button>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <PocModal url={pocUrl} onClose={() => setPocUrl(null)} />
    </div>
  );
}
