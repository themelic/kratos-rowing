'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Profile, supabase, Workout } from '@/lib/supabase';
import {
  calculateHandicappedSeconds,
  formatDateTR,
  formatSecondsToTime,
  getMasterCategory,
  parseTimeToSeconds,
} from '@/utils/wrm';
import { exportWorkoutsCSV, exportWorkoutsJSON } from '@/utils/export';
import ProgressChart from '@/components/ProgressChart';
import PocModal from '@/components/PocModal';

export default function DashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  const [selectedAthleteId, setSelectedAthleteId] = useState<string>('');
  const [chartDistance, setChartDistance] = useState<1000 | 2000 | 5000>(2000);
  const [pocUrl, setPocUrl] = useState<string | null>(null);

  // Form State
  const [workoutDate, setWorkoutDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [distance, setDistance] = useState<1000 | 2000 | 5000>(2000);
  const [timeInput, setTimeInput] = useState('');
  const [paceInput, setPaceInput] = useState('');
  const [strokeRate, setStrokeRate] = useState('26');
  const [heartRate, setHeartRate] = useState('155');
  const [pocFile, setPocFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function loadData(currentProfile: Profile) {
    let query = supabase
      .from('workouts')
      .select('*, profiles(full_name, birth_year, gender)')
      .order('workout_date', { ascending: false });

    if (currentProfile.role === 'athlete') {
      query = query.eq('user_id', currentProfile.id);
    }

    const { data } = await query;
    if (data) setWorkouts(data as Workout[]);
  }

  useEffect(() => {
    async function init() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/login');
        return;
      }

      const { data: prof } = await supabase.from('profiles').select('*').eq('id', session.user.id).single();
      if (prof) {
        setProfile(prof as Profile);
        setSelectedAthleteId(prof.id);
        await loadData(prof as Profile);
      }
    }
    init();
  }, [router]);

  const masterCategory = useMemo(() => {
    if (!profile) return '';
    return getMasterCategory(profile.birth_year, parseInt(workoutDate.slice(0, 4), 10));
  }, [profile, workoutDate]);

  // Süre yazıldıkça 500m Pace otomatik hesapla
  function handleTimeChange(val: string) {
    setTimeInput(val);
    const secs = parseTimeToSeconds(val);
    if (secs) {
      const paceSecs = secs / (distance / 500);
      setPaceInput(formatSecondsToTime(paceSecs));
    }
  }

  async function handleSaveWorkout(e: React.FormEvent) {
    e.preventDefault();
    if (!profile || !pocFile) {
      setError('Lütfen PoC fotoğrafını yükleyin.');
      return;
    }

    const rawSeconds = parseTimeToSeconds(timeInput);
    const paceSeconds = parseTimeToSeconds(paceInput);

    if (!rawSeconds || !paceSeconds) {
      setError('Süre ve Pace formatı dk:sn.salise (örn: 07:24.5) olmalıdır.');
      return;
    }

    setSubmitting(true);
    setError('');

    const fileExt = pocFile.name.split('.').pop();
    const filePath = `${profile.id}/${Date.now()}.${fileExt}`;

    const { error: uploadError } = await supabase.storage.from('poc-images').upload(filePath, pocFile);
    if (uploadError) {
      setError('Fotoğraf yüklenemedi: ' + uploadError.message);
      setSubmitting(false);
      return;
    }

    const { data: { publicUrl } } = supabase.storage.from('poc-images').getPublicUrl(filePath);
    const workoutYear = parseInt(workoutDate.slice(0, 4), 10);
    const handicappedSeconds = calculateHandicappedSeconds(rawSeconds, distance, profile.birth_year, profile.gender, workoutYear);

    const { error: insertError } = await supabase.from('workouts').insert({
      user_id: profile.id,
      workout_date: workoutDate,
      distance,
      raw_seconds: rawSeconds,
      handicapped_seconds: handicappedSeconds,
      pace_seconds: paceSeconds,
      stroke_rate: parseInt(strokeRate, 10),
      heart_rate: parseInt(heartRate, 10),
      master_category: masterCategory,
      poc_image_url: publicUrl,
    });

    if (insertError) {
      setError(insertError.message);
      setSubmitting(false);
      return;
    }

    setTimeInput('');
    setPaceInput('');
    setPocFile(null);
    setSubmitting(false);
    await loadData(profile);
  }

  // Antrenör için benzersiz sporcu listesi
  const athleteOptions = useMemo(() => {
    const map = new Map<string, string>();
    workouts.forEach((w) => {
      if (w.profiles?.full_name) map.set(w.user_id, w.profiles.full_name);
    });
    return Array.from(map.entries());
  }, [workouts]);

  const activeWorkouts = useMemo(() => {
    if (profile?.role === 'coach' && selectedAthleteId !== 'ALL') {
      return workouts.filter((w) => w.user_id === selectedAthleteId);
    }
    return workouts;
  }, [workouts, profile, selectedAthleteId]);

  const chartWorkouts = useMemo(() => {
    return activeWorkouts.filter((w) => w.distance === chartDistance);
  }, [activeWorkouts, chartDistance]);

  if (!profile) return <p style={{ padding: '2rem' }}>Yükleniyor...</p>;

  return (
    <div>
      {/* YENİ ANTRENMAN GİRİŞ KARTI */}
      <div className="card">
        <h2 style={{ fontSize: '1.15rem', color: 'var(--navy-primary)', marginBottom: '0.75rem' }}>
          Yeni Antrenman Kaydı (1x)
        </h2>
        {error && <p className="error-msg">{error}</p>}

        <form onSubmit={handleSaveWorkout}>
          <div className="form-grid">
            <div className="form-group">
              <label>Ad Soyad</label>
              <input readOnly value={profile.full_name} />
            </div>
            <div className="form-group">
              <label>Doğum Yılı / Kategori</label>
              <input readOnly value={`${profile.birth_year} (${masterCategory})`} />
            </div>
            <div className="form-group">
              <label>Tarih</label>
              <input type="date" required value={workoutDate} onChange={(e) => setWorkoutDate(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Mesafe</label>
              <select value={distance} onChange={(e) => setDistance(Number(e.target.value) as 1000 | 2000 | 5000)}>
                <option value={1000}>1000m</option>
                <option value={2000}>2000m</option>
                <option value={5000}>5000m</option>
              </select>
            </div>
            <div className="form-group">
              <label>Süre (dk:sn.salise)</label>
              <input required placeholder="07:25.4" value={timeInput} onChange={(e) => handleTimeChange(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Pace (500m)</label>
              <input required placeholder="01:51.3" value={paceInput} onChange={(e) => setPaceInput(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Tempo (SPM)</label>
              <input type="number" required min="14" max="50" value={strokeRate} onChange={(e) => setStrokeRate(e.target.value)} />
            </div>
            <div className="form-group">
              <label>Nabız (BPM)</label>
              <input type="number" required min="60" max="220" value={heartRate} onChange={(e) => setHeartRate(e.target.value)} />
            </div>
          </div>

          <div className="form-group">
            <label>PoC Kanıt Fotoğrafı (Ekran Görüntüsü)</label>
            <input type="file" accept="image/*" required onChange={(e) => setPocFile(e.target.files?.[0] || null)} />
          </div>

          <button className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Kaydediliyor...' : 'Kaydet ve Handikap Hesapla'}
          </button>
        </form>
      </div>

      {/* GELİŞİM GRAFİĞİ VE ANTRENÖR KONTROLLERİ */}
      <div className="card">
        <div className="toolbar">
          <h3 style={{ fontSize: '1.05rem', color: 'var(--navy-primary)' }}>
            Son 10 Kayıt Gelişimi (Saniye Bazlı)
          </h3>

          <div className="tab-group">
            {profile.role === 'coach' && (
              <select value={selectedAthleteId} onChange={(e) => setSelectedAthleteId(e.target.value)}>
                <option value="ALL">Tüm Sporcular (Tablo)</option>
                {athleteOptions.map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            )}

            {([1000, 2000, 5000] as const).map((d) => (
              <button
                key={d}
                className={`btn btn-outline ${chartDistance === d ? 'active' : ''}`}
                onClick={() => setChartDistance(d)}
              >
                {d}m
              </button>
            ))}
          </div>
        </div>

        {selectedAthleteId !== 'ALL' ? (
          <ProgressChart workouts={chartWorkouts} useHandicap={false} />
        ) : (
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>Grafik görmek için listeden bir sporcu seçin.</p>
        )}
      </div>

      {/* KAYIT GEÇMİŞİ VE DIŞA AKTARMA */}
      <div className="card">
        <div className="toolbar">
          <h3 style={{ fontSize: '1.05rem', color: 'var(--navy-primary)' }}>
            Antrenman Geçmişi ({activeWorkouts.length})
          </h3>

          {profile.role === 'coach' && (
            <div className="tab-group">
              <button className="btn btn-secondary" onClick={() => exportWorkoutsCSV(activeWorkouts)}>CSV İndir</button>
              <button className="btn btn-outline" onClick={() => exportWorkoutsJSON(activeWorkouts)}>JSON İndir</button>
            </div>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Tarih</th>
                {profile.role === 'coach' && <th>Sporcu</th>}
                <th>Mesafe</th>
                <th>Kat.</th>
                <th>Ham Süre</th>
                <th>Handikaplı</th>
                <th>Pace</th>
                <th>Tempo</th>
                <th>Nabız</th>
                <th>PoC</th>
              </tr>
            </thead>
            <tbody>
              {activeWorkouts.map((w) => (
                <tr key={w.id}>
                  <td>{formatDateTR(w.workout_date)}</td>
                  {profile.role === 'coach' && <td>{w.profiles?.full_name}</td>}
                  <td>{w.distance}m</td>
                  <td><span className="badge">{w.master_category}</span></td>
                  <td className="highlight-time">{formatSecondsToTime(w.raw_seconds)}</td>
                  <td>{formatSecondsToTime(w.handicapped_seconds)}</td>
                  <td>{formatSecondsToTime(w.pace_seconds)}</td>
                  <td>{w.stroke_rate}</td>
                  <td>{w.heart_rate}</td>
                  <td>
                    <button className="btn btn-outline" style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }} onClick={() => setPocUrl(w.poc_image_url)}>
                      Görsel
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <PocModal url={pocUrl} onClose={() => setPocUrl(null)} />
    </div>
  );
}
