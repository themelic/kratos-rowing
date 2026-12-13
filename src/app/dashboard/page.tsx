'use client';

import { useEffect, useMemo,useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Profile, supabase, Workout } from '@/lib/supabase';
import {
  calculateHandicappedSeconds,
  formatDateTR,
  formatSecondsToTime,
  getMasterCategory,
  MASTER_CATEGORIES, 
  parseTimeToSeconds,
} from '@/utils/wrm';
import { exportWorkoutsCSV, exportWorkoutsJSON } from '@/utils/export';
import ProgressChart from '@/components/ProgressChart';
import PocModal from '@/components/PocModal';

export default function DashboardPage() {
  const router = useRouter();
  //Below code add by gemini
  const fileInputRef = useRef<HTMLInputElement | null>(null);
   // Şifre Değiştirme State
  const [showPassBox, setShowPassBox] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passMsg, setPassMsg] = useState('');
  
  const [profile, setProfile] = useState<Profile | null>(null);
  const [workouts, setWorkouts] = useState<Workout[]>([]);
  //const [selectedAthleteId, setSelectedAthleteId] = useState<string>('');
  //const [chartDistance, setChartDistance] = useState<1000 | 2000 | 5000>(2000);
  const [pocUrl, setPocUrl] = useState<string | null>(null);

    // Form ve Düzenleme State
  const [editingWorkout, setEditingWorkout] = useState<Workout | null>(null);
  const [workoutDate, setWorkoutDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [distance, setDistance] = useState<1000 | 2000 | 3000 | 5000>(2000);
  const [timeInput, setTimeInput] = useState('');
  const [paceInput, setPaceInput] = useState('');
  const [strokeRate, setStrokeRate] = useState('26');
  const [heartRate, setHeartRate] = useState('155');
  const [pocFile, setPocFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  
  // Form State
  //const [workoutDate, setWorkoutDate] = useState(() => new Date().toISOString().slice(0, 10));
  //const [distance, setDistance] = useState<1000 | 2000 | 5000>(2000);
  //const [timeInput, setTimeInput] = useState('');
  //const [paceInput, setPaceInput] = useState('');
  //const [strokeRate, setStrokeRate] = useState('26');
  //const [heartRate, setHeartRate] = useState('155');
  //const [pocFile, setPocFile] = useState<File | null>(null);
  //const [submitting, setSubmitting] = useState(false);
  //const [error, setError] = useState('');

  // Gelişmiş Filtre State (Antrenör & Geçmiş Tablosu)
  const [selectedAthleteId, setSelectedAthleteId] = useState<string>('ALL');
  const [filterDistance, setFilterDistance] = useState<string>('ALL');
  const [filterCategory, setFilterCategory] = useState<string>('ALL');
  const [filterPoc, setFilterPoc] = useState<'ALL' | 'WITH' | 'WITHOUT'>('ALL');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');
  // Ana Kayıtlar Tablosu Sıralama State
  type SortField = 'workout_date' | 'full_name' | 'distance' | 'master_category' | 'raw_seconds' | 'handicapped_seconds' | 'pace_seconds' | 'stroke_rate' | 'heart_rate';
  const [sortField, setSortField] = useState<SortField>('workout_date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      // Süre ve Pace sütunlarında ilk tıklamada en hızlı (en düşük) dereceyi üste getir
      const defaultAsc = ['raw_seconds', 'handicapped_seconds', 'pace_seconds', 'full_name', 'master_category'].includes(field);
      setSortDir(defaultAsc ? 'asc' : 'desc');
    }
  }

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return <span style={{ opacity: 0.35, marginLeft: '4px' }}>↕</span>;
    return <span style={{ marginLeft: '4px', color: 'var(--kratos-red)' }}>{sortDir === 'asc' ? '▲' : '▼'}</span>;
  };
  
  const [chartDistance, setChartDistance] = useState<1000 | 2000 | 3000 | 5000>(2000);
  const [chartHandicap, setChartHandicap] = useState<boolean>(false);
  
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
        const typedProf = prof as Profile;
        setProfile(typedProf);
        setSelectedAthleteId(typedProf.role === 'coach' ? 'ALL' : typedProf.id);
        await loadData(typedProf);
        
        //setProfile(prof as Profile);
        //setSelectedAthleteId(prof.id);
        //await loadData(prof as Profile);
      }
    }
    init();
  }, [router]);

  const masterCategory = useMemo(() => {
    if (!profile) return '';
    return getMasterCategory(profile.birth_year, parseInt(workoutDate.slice(0, 4), 10));
  }, [profile, workoutDate]);

    // Şifre Güncelleme
  async function handlePasswordUpdate(e: React.FormEvent) {
    e.preventDefault();
    setPassMsg('');
    if (newPassword.length < 6) {
      setPassMsg('Şifre en az 6 karakter olmalıdır.');
      return;
    }
    const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
    if (updateErr) {
      setPassMsg('Hata: ' + updateErr.message);
    } else {
      setPassMsg('Şifreniz başarıyla güncellendi.');
      setNewPassword('');
    }
  }
  // Süre yazıldıkça 500m Pace otomatik hesapla
  function handleTimeChange(val: string) {
    setTimeInput(val);
    const secs = parseTimeToSeconds(val);
    if (secs) {
      const paceSecs = secs / (distance / 500);
      setPaceInput(formatSecondsToTime(paceSecs));
    }
  }

  function startEdit(w: Workout) {
    setEditingWorkout(w);
    setWorkoutDate(w.workout_date);
    setDistance(w.distance);
    setTimeInput(formatSecondsToTime(w.raw_seconds));
    setPaceInput(formatSecondsToTime(w.pace_seconds));
    setStrokeRate(String(w.stroke_rate));
    setHeartRate(String(w.heart_rate));
    setPocFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function cancelEdit() {
    setEditingWorkout(null);
    setWorkoutDate(new Date().toISOString().slice(0, 10));
    setDistance(2000);
    setTimeInput('');
    setPaceInput('');
    setStrokeRate('26');
    setHeartRate('155');
    setPocFile(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
    setError('');
  }

  async function handleDeleteWorkout(id: string) {
    if (!profile) return;
    if (!window.confirm('Bu antrenman kaydını silmek istediğinize emin misiniz?')) return;

    const { error: delErr } = await supabase.from('workouts').delete().eq('id', id);
    if (delErr) {
      alert('Silme hatası: ' + delErr.message);
      return;
    }
    if (editingWorkout?.id === id) cancelEdit();
    await loadData(profile);
  }
  
  async function handleSaveWorkout(e: React.FormEvent) {
    e.preventDefault();
    if (!profile) {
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

    let finalPocUrl: string | null = editingWorkout ? editingWorkout.poc_image_url : null;
    if (pocFile) {
      const fileExt = pocFile.name.split('.').pop();
      const filePath = `${profile.id}/${Date.now()}.${fileExt}`;

      const { error: uploadError } = await supabase.storage.from('poc-images').upload(filePath, pocFile);
      if (uploadError) {
        setError('Fotoğraf yüklenemedi: ' + uploadError.message);
        setSubmitting(false);
        return;
      }
      const { data: { publicUrl } } = supabase.storage.from('poc-images').getPublicUrl(filePath);
      finalPocUrl = publicUrl;
    }
    const workoutYear = parseInt(workoutDate.slice(0, 4), 10);
    const handicappedSeconds = calculateHandicappedSeconds(rawSeconds, distance, profile.birth_year, profile.gender, workoutYear);
//inserted by Gemini
   const payload = {
      workout_date: workoutDate,
      distance,
      raw_seconds: rawSeconds,
      handicapped_seconds: handicappedSeconds,
      pace_seconds: paceSeconds,
      stroke_rate: parseInt(strokeRate, 10),
      heart_rate: parseInt(heartRate, 10),
      master_category: masterCategory,
      poc_image_url: finalPocUrl,
    };

      if (editingWorkout) {
      const { error: updateErr } = await supabase
        .from('workouts')
        .update(payload)
        .eq('id', editingWorkout.id);

      if (updateErr) {
        setError(updateErr.message);
        setSubmitting(false);
        return;
      }
    } else {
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
      //poc_image_url: publicUrl,
      poc_image_url: finalPocUrl,
    });

    if (insertError) {
      setError(insertError.message);
      setSubmitting(false);
      return;
    }
//CHECK IF ERROR ACCURS
    setTimeInput('');
    setPaceInput('');
    setPocFile(null);
    setSubmitting(false);
    await loadData(profile);
  }
    cancelEdit();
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

  // Gelişmiş Filtrelenmiş Kayıtlar
  const filteredWorkouts = useMemo(() => {
    const list = workouts.filter((w) => {
      if (profile?.role === 'coach' && selectedAthleteId !== 'ALL' && w.user_id !== selectedAthleteId) return false;
      if (filterDistance !== 'ALL' && w.distance !== Number(filterDistance)) return false;
      if (filterCategory !== 'ALL' && w.master_category !== filterCategory) return false;
      if (filterPoc === 'WITH' && !w.poc_image_url) return false;
      if (filterPoc === 'WITHOUT' && w.poc_image_url) return false;
      if (dateFrom && w.workout_date < dateFrom) return false;
      if (dateTo && w.workout_date > dateTo) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      let comparison = 0;

      if (sortField === 'full_name') {
        const nameA = a.profiles?.full_name || '';
        const nameB = b.profiles?.full_name || '';
        comparison = nameA.localeCompare(nameB, 'tr');
      } else if (sortField === 'workout_date' || sortField === 'master_category') {
        comparison = String(a[sortField] || '').localeCompare(String(b[sortField] || ''));
      } else {
        const numA = parseFloat(String(a[sortField])) || 0;
        const numB = parseFloat(String(b[sortField])) || 0;
        comparison = numA - numB;
      }

      return sortDir === 'asc' ? comparison : -comparison;
    });
  }, [workouts, profile, selectedAthleteId, filterDistance, filterCategory, filterPoc, dateFrom, dateTo, sortField, sortDir]);

  // Antrenör / Filtre Özet İstatistikleri
  const summaryStats = useMemo(() => {
    if (filteredWorkouts.length === 0) return null;
    const avgTempo = Math.round(
      filteredWorkouts.reduce((acc, w) => acc + w.stroke_rate, 0) / filteredWorkouts.length
    );
    const bestHandicapped = Math.min(...filteredWorkouts.map((w) => w.handicapped_seconds));
    return {
      count: filteredWorkouts.length,
      avgTempo,
      bestHandicapped: formatSecondsToTime(bestHandicapped),
    };
  }, [filteredWorkouts]);

  // Antrenör İçin Sporcu Bazlı Devamlılık ve Toplam Mesafe Özeti
  const clubAthleteSummary = useMemo(() => {
    if (profile?.role !== 'coach') return [];

    // Tek bir sporcu seçili olsa bile kulüp genelini veya aktif tarih/mesafe filtresini baz alır
    const baseList = workouts.filter((w) => {
      if (filterDistance !== 'ALL' && w.distance !== Number(filterDistance)) return false;
      if (filterCategory !== 'ALL' && w.master_category !== filterCategory) return false;
      if (filterPoc === 'WITH' && !w.poc_image_url) return false;
      if (filterPoc === 'WITHOUT' && w.poc_image_url) return false;
      if (dateFrom && w.workout_date < dateFrom) return false;
      if (dateTo && w.workout_date > dateTo) return false;
      return true;
    });

    const map = new Map<
      string,
      {
        userId: string;
        fullName: string;
        category: string;
        sessionCount: number;
        totalMeters: number;
        lastWorkoutDate: string;
      }
    >();

    for (const w of baseList) {
      const existing = map.get(w.user_id);
      if (!existing) {
        map.set(w.user_id, {
          userId: w.user_id,
          fullName: w.profiles?.full_name || 'Bilinmeyen Sporcu',
          category: w.master_category,
          sessionCount: 1,
          totalMeters: w.distance,
          lastWorkoutDate: w.workout_date,
        });
      } else {
        existing.sessionCount += 1;
        existing.totalMeters += w.distance;
        if (w.workout_date > existing.lastWorkoutDate) {
          existing.lastWorkoutDate = w.workout_date;
          existing.category = w.master_category;
        }
      }
    }

    // En yüksek toplam mesafe çekenden en düşüğe doğru sırala
    return Array.from(map.values()).sort((a, b) => b.totalMeters - a.totalMeters);
  }, [workouts, profile, filterDistance, filterCategory, filterPoc, dateFrom, dateTo]);

  
  // Grafik Verisi (Sporcunun kendisi veya antrenörün seçtiği tek sporcu)
  const chartWorkouts = useMemo(() => {
    const targetId = profile?.role === 'coach' ? selectedAthleteId : profile?.id;
    if (!targetId || targetId === 'ALL') return [];
    return workouts.filter((w) => w.user_id === targetId && w.distance === chartDistance);
  }, [workouts, profile, selectedAthleteId, chartDistance]);

  function resetFilters() {
    setSelectedAthleteId(profile?.role === 'coach' ? 'ALL' : profile?.id || 'ALL');
    setFilterDistance('ALL');
    setFilterCategory('ALL');
    setFilterPoc('ALL');
    setDateFrom('');
    setDateTo('');
  }

  // Removed by GEMINI
  //const activeWorkouts = useMemo(() => {
  //  if (profile?.role === 'coach' && selectedAthleteId !== 'ALL') {
  //    return workouts.filter((w) => w.user_id === selectedAthleteId);
  //  }
 //   return workouts;
  //}, [workouts, profile, selectedAthleteId]);

  //const chartWorkouts = useMemo(() => {
  //  return activeWorkouts.filter((w) => w.distance === chartDistance);
  //}, [activeWorkouts, chartDistance]);

  if (!profile) return <p style={{ padding: '2rem' }}>Yükleniyor...</p>;

  return (
    <div>
      {/* HESAP VE ŞİFRE DEĞİŞTİRME ÇUBUĞU */}
      <div className="card" style={{ padding: '0.85rem 1.25rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
          <div>
            <strong>{profile.full_name}</strong>{' '}
            <span className="badge">{profile.role === 'coach' ? 'Antrenör / Yönetici' : 'Sporcu'}</span>{' '}
            <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>({profile.birth_year})</span>
          </div>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.35rem 0.75rem', fontSize: '0.82rem' }}
            onClick={() => { setShowPassBox(!showPassBox); setPassMsg(''); }}
          >
            {showPassBox ? 'Kapat' : 'Şifre Değiştir'}
          </button>
        </div>

        {showPassBox && (
          <form onSubmit={handlePasswordUpdate} style={{ marginTop: '0.85rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="password"
              required
              minLength={6}
              placeholder="Yeni şifre (en az 6 karakter)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              style={{ flex: '1', minWidth: '200px' }}
            />
            <button type="submit" className="btn btn-secondary">Şifreyi Güncelle</button>
            {passMsg && <span style={{ fontSize: '0.85rem', color: 'var(--sea-blue)', width: '100%' }}>{passMsg}</span>}
          </form>
        )}
      </div>

      {/* YENİ / DÜZENLE ANTRENMAN GİRİŞ KARTI */}
      <div className="card" style={editingWorkout ? { borderColor: 'var(--kratos-red)', borderWidth: '2px' } : undefined}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
          <h2 style={{ fontSize: '1.15rem', color: 'var(--navy-primary)' }}>
            {editingWorkout ? 'Antrenman Kaydını Düzenle' : 'Yeni Antrenman Kaydı (1x)'}
          </h2>
          {editingWorkout && (
            <button type="button" className="btn btn-outline" onClick={cancelEdit}>
              İptal Et
            </button>
          )}
        </div>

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
              <select value={distance} onChange={(e) => setDistance(Number(e.target.value) as 1000 | 2000 | 3000 | 5000)}>
                <option value={1000}>1000m</option>
                <option value={2000}>2000m</option>
                <option value={3000}>3000m</option>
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
            <label>
              PoC Kanıt Fotoğrafı (Opsiyonel){' '}
              {editingWorkout?.poc_image_url && !pocFile && (
                <span style={{ color: 'var(--sea-blue)' }}>— Mevcut görsel korunacak (değiştirmek için dosya seçin)</span>
              )}
            </label>
            <input ref={fileInputRef} type="file" accept="image/*" onChange={(e) => setPocFile(e.target.files?.[0] || null)} />
          </div>

          <button className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Kaydediliyor...' : editingWorkout ? 'Değişiklikleri Güncelle' : 'Kaydet ve Handikap Hesapla'}
          </button>
        </form>
      </div>

      {/* GELİŞİM GRAFİĞİ */}
      <div className="card">
        <div className="toolbar">
          <h3 style={{ fontSize: '1.05rem', color: 'var(--navy-primary)' }}>
            Son 10 Kayıt Gelişimi (Saniye Bazlı)
          </h3>

          <div className="tab-group" style={{ flexWrap: 'wrap' }}>
            <button
              type="button"
              className={`btn ${chartHandicap ? 'btn-secondary' : 'btn-outline'}`}
              style={{ padding: '0.35rem 0.65rem', fontSize: '0.82rem' }}
              onClick={() => setChartHandicap(!chartHandicap)}
            >
              {chartHandicap ? 'Handikaplı' : 'Ham Süre'}
            </button>

            {([1000, 2000, 3000, 5000] as const).map((d) => (
              <button
                key={d}
                type="button"
                className={`btn btn-outline ${chartDistance === d ? 'active' : ''}`}
                style={{ padding: '0.35rem 0.65rem', fontSize: '0.82rem' }}
                onClick={() => setChartDistance(d)}
              >
                {d}m
              </button>
            ))}
          </div>
        </div>

        {profile.role === 'coach' && selectedAthleteId === 'ALL' ? (
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Bireysel gelişim grafiğini görüntülemek için aşağıdaki filtreden bir sporcu seçin.
          </p>
        ) : (
          <ProgressChart workouts={chartWorkouts} useHandicap={chartHandicap} />
        )}
      </div>

      {/* GELİŞMİŞ FİLTRELER VE KAYIT GEÇMİŞİ */}
      <div className="card">
        <div className="toolbar">
          <h3 style={{ fontSize: '1.05rem', color: 'var(--navy-primary)' }}>
            Antrenman Kayıtları ({filteredWorkouts.length})
          </h3>

          {profile.role === 'coach' && (
            <div className="tab-group">
              <button type="button" className="btn btn-secondary" onClick={() => exportWorkoutsCSV(filteredWorkouts)}>
                CSV İndir ({filteredWorkouts.length})
              </button>
              <button type="button" className="btn btn-outline" onClick={() => exportWorkoutsJSON(filteredWorkouts)}>
                JSON İndir
              </button>
            </div>
          )}
        </div>

        {/* FİLTRE ÇUBUĞU */}
        <div className="form-grid" style={{ marginBottom: '1rem', padding: '0.75rem', background: 'var(--bg-main)', borderRadius: 'var(--radius)' }}>
          {profile.role === 'coach' && (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Sporcu</label>
              <select value={selectedAthleteId} onChange={(e) => setSelectedAthleteId(e.target.value)}>
                <option value="ALL">Tüm Sporcular</option>
                {athleteOptions.map(([id, name]) => (
                  <option key={id} value={id}>{name}</option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Mesafe</label>
            <select value={filterDistance} onChange={(e) => setFilterDistance(e.target.value)}>
              <option value="ALL">Tümü</option>
              <option value="1000">1000m</option>
              <option value="2000">2000m</option>
              <option value="3000">3000m</option>
              <option value="5000">5000m</option>
            </select>
          </div>

          {profile.role === 'coach' && (
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label>Master Kategorisi</label>
              <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
                <option value="ALL">Tümü (A–M)</option>
                {MASTER_CATEGORIES.map((c) => (
                  <option key={c} value={c}>Kategori {c}</option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>PoC Durumu</label>
            <select value={filterPoc} onChange={(e) => setFilterPoc(e.target.value as 'ALL' | 'WITH' | 'WITHOUT')}>
              <option value="ALL">Tümü</option>
              <option value="WITH">PoC Görselli</option>
              <option value="WITHOUT">PoC Görselsiz</option>
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Başlangıç Tarihi</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Bitiş Tarihi</label>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
          </div>

          <div className="form-group" style={{ marginBottom: 0, justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-outline" onClick={resetFilters}>
              Filtreleri Sıfırla
            </button>
          </div>
        </div>

        {/* ANTRENÖR ÖZET İSTATİSTİK BANDI */}
        {profile.role === 'coach' && summaryStats && (
          <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBottom: '1rem', fontSize: '0.88rem' }}>
            <span className="badge">Seçili Kayıt: {summaryStats.count}</span>
            <span className="badge">Ort. Tempo: {summaryStats.avgTempo} spm</span>
            <span className="badge" style={{ background: '#FEE2E2', color: 'var(--kratos-red)' }}>
              En İyi Handikaplı: {summaryStats.bestHandicapped}
            </span>
          </div>
        )}

        {/* ANTRENÖR KULÜP GENELİ SPORCU DEVAMLILIK TABLOSU */}
        {profile.role === 'coach' && clubAthleteSummary.length > 0 && (
          <div style={{ marginBottom: '1.25rem' }}>
            <h4 style={{ fontSize: '0.95rem', color: 'var(--navy-primary)', marginBottom: '0.5rem' }}>
              Kulüp Devamlılık ve Toplam Mesafe Özeti ({clubAthleteSummary.length} Sporcu)
            </h4>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Sporcu</th>
                    <th>Kat.</th>
                    <th>Toplam Antrenman</th>
                    <th>Toplam Mesafe</th>
                    <th>Son Antrenman</th>
                  </tr>
                </thead>
                <tbody>
                  {clubAthleteSummary.map((item, idx) => (
                    <tr
                      key={item.userId}
                      style={{
                        cursor: 'pointer',
                        background: selectedAthleteId === item.userId ? '#EFF6FF' : undefined,
                      }}
                      onClick={() =>
                        setSelectedAthleteId(selectedAthleteId === item.userId ? 'ALL' : item.userId)
                      }
                      title="Sporcunun kayıtlarını filtrelemek için tıklayın"
                    >
                      <td><strong>{idx + 1}</strong></td>
                      <td>{item.fullName}</td>
                      <td><span className="badge">{item.category}</span></td>
                      <td>{item.sessionCount} kayıt</td>
                      <td className="highlight-time">{item.totalMeters.toLocaleString('tr-TR')} m</td>
                      <td>{formatDateTR(item.lastWorkoutDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        
        <div className="table-wrap">
          <table>
                        <thead>
              <tr>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => handleSort('workout_date')}>
                  Tarih{renderSortIcon('workout_date')}
                </th>
                {profile.role === 'coach' && (
                  <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => handleSort('full_name')}>
                    Sporcu{renderSortIcon('full_name')}
                  </th>
                )}
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => handleSort('distance')}>
                  Mesafe{renderSortIcon('distance')}
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => handleSort('master_category')}>
                  Kat.{renderSortIcon('master_category')}
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => handleSort('raw_seconds')}>
                  Ham Süre{renderSortIcon('raw_seconds')}
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => handleSort('handicapped_seconds')}>
                  Handikaplı{renderSortIcon('handicapped_seconds')}
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => handleSort('pace_seconds')}>
                  Pace{renderSortIcon('pace_seconds')}
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => handleSort('stroke_rate')}>
                  Tempo{renderSortIcon('stroke_rate')}
                </th>
                <th style={{ cursor: 'pointer', userSelect: 'none' }} onClick={() => handleSort('heart_rate')}>
                  Nabız{renderSortIcon('heart_rate')}
                </th>
                <th>PoC</th>
                <th>İşlem</th>
              </tr>
            </thead>

            <tbody>
              {filteredWorkouts.length === 0 ? (
                <tr>
                  <td colSpan={profile.role === 'coach' ? 11 : 10} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                    Filtreye uygun kayıt bulunamadı.
                  </td>
                </tr>
              ) : (
                filteredWorkouts.map((w) => (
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
                      {w.poc_image_url ? (
                        <button
                          type="button"
                          className="btn btn-outline"
                          style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                          onClick={() => setPocUrl(w.poc_image_url)}
                        >
                          Görsel
                        </button>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
                    <td>
                      {w.user_id === profile.id ? (
                        <div style={{ display: 'flex', gap: '0.35rem' }}>
                          <button
                            type="button"
                            className="btn btn-outline"
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                            onClick={() => startEdit(w)}
                          >
                            Düzenle
                          </button>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }}
                            onClick={() => handleDeleteWorkout(w.id)}
                          >
                            Sil
                          </button>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>—</span>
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
    
    // <div>
      // {/* YENİ ANTRENMAN GİRİŞ KARTI */}
      // <div className="card">
        // <h2 style={{ fontSize: '1.15rem', color: 'var(--navy-primary)', marginBottom: '0.75rem' }}>
          // Yeni Antrenman Kaydı (1x)
        // </h2>
        // {error && <p className="error-msg">{error}</p>}

        // <form onSubmit={handleSaveWorkout}>
          // <div className="form-grid">
            // <div className="form-group">
              // <label>Ad Soyad</label>
              // <input readOnly value={profile.full_name} />
            // </div>
            // <div className="form-group">
              // <label>Doğum Yılı / Kategori</label>
              // <input readOnly value={`${profile.birth_year} (${masterCategory})`} />
            // </div>
            // <div className="form-group">
              // <label>Tarih</label>
              // <input type="date" required value={workoutDate} onChange={(e) => setWorkoutDate(e.target.value)} />
            // </div>
            // <div className="form-group">
              // <label>Mesafe</label>
              // <select value={distance} onChange={(e) => setDistance(Number(e.target.value) as 1000 | 2000 | 5000)}>
                // <option value={1000}>1000m</option>
                // <option value={2000}>2000m</option>
                // <option value={5000}>5000m</option>
              // </select>
            // </div>
            // <div className="form-group">
              // <label>Süre (dk:sn.salise)</label>
              // <input required placeholder="07:25.4" value={timeInput} onChange={(e) => handleTimeChange(e.target.value)} />
            // </div>
            // <div className="form-group">
              // <label>Pace (500m)</label>
              // <input required placeholder="01:51.3" value={paceInput} onChange={(e) => setPaceInput(e.target.value)} />
            // </div>
            // <div className="form-group">
              // <label>Tempo (SPM)</label>
              // <input type="number" required min="14" max="50" value={strokeRate} onChange={(e) => setStrokeRate(e.target.value)} />
            // </div>
            // <div className="form-group">
              // <label>Nabız (BPM)</label>
              // <input type="number" required min="60" max="220" value={heartRate} onChange={(e) => setHeartRate(e.target.value)} />
            // </div>
          // </div>

          // <div className="form-group">
            // <label>PoC Kanıt Fotoğrafı (Ekran Görüntüsü)</label>
            // <input type="file" accept="image/*" required onChange={(e) => setPocFile(e.target.files?.[0] || null)} />
          // </div>

          // <button className="btn btn-primary" disabled={submitting}>
            // {submitting ? 'Kaydediliyor...' : 'Kaydet ve Handikap Hesapla'}
          // </button>
        // </form>
      // </div>

      // {/* GELİŞİM GRAFİĞİ VE ANTRENÖR KONTROLLERİ */}
      // <div className="card">
        // <div className="toolbar">
          // <h3 style={{ fontSize: '1.05rem', color: 'var(--navy-primary)' }}>
            // Son 10 Kayıt Gelişimi (Saniye Bazlı)
          // </h3>

          // <div className="tab-group">
            // {profile.role === 'coach' && (
              // <select value={selectedAthleteId} onChange={(e) => setSelectedAthleteId(e.target.value)}>
                // <option value="ALL">Tüm Sporcular (Tablo)</option>
                // {athleteOptions.map(([id, name]) => (
                  // <option key={id} value={id}>{name}</option>
                // ))}
              // </select>
            // )}

            // {([1000, 2000, 5000] as const).map((d) => (
              // <button
                // key={d}
                // className={`btn btn-outline ${chartDistance === d ? 'active' : ''}`}
                // onClick={() => setChartDistance(d)}
              // >
                // {d}m
              // </button>
            // ))}
          // </div>
        // </div>

        // {selectedAthleteId !== 'ALL' ? (
          // <ProgressChart workouts={chartWorkouts} useHandicap={false} />
        // ) : (
          // <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>Grafik görmek için listeden bir sporcu seçin.</p>
        // )}
      // </div>

      // {/* KAYIT GEÇMİŞİ VE DIŞA AKTARMA */}
      // <div className="card">
        // <div className="toolbar">
          // <h3 style={{ fontSize: '1.05rem', color: 'var(--navy-primary)' }}>
            // Antrenman Geçmişi ({activeWorkouts.length})
          // </h3>

          // {profile.role === 'coach' && (
            // <div className="tab-group">
              // <button className="btn btn-secondary" onClick={() => exportWorkoutsCSV(activeWorkouts)}>CSV İndir</button>
              // <button className="btn btn-outline" onClick={() => exportWorkoutsJSON(activeWorkouts)}>JSON İndir</button>
            // </div>
          // )}
        // </div>

        // <div className="table-wrap">
          // <table>
            // <thead>
              // <tr>
                // <th>Tarih</th>
                // {profile.role === 'coach' && <th>Sporcu</th>}
                // <th>Mesafe</th>
                // <th>Kat.</th>
                // <th>Ham Süre</th>
                // <th>Handikaplı</th>
                // <th>Pace</th>
                // <th>Tempo</th>
                // <th>Nabız</th>
                // <th>PoC</th>
              // </tr>
            // </thead>
            // <tbody>
              // {activeWorkouts.map((w) => (
                // <tr key={w.id}>
                  // <td>{formatDateTR(w.workout_date)}</td>
                  // {profile.role === 'coach' && <td>{w.profiles?.full_name}</td>}
                  // <td>{w.distance}m</td>
                  // <td><span className="badge">{w.master_category}</span></td>
                  // <td className="highlight-time">{formatSecondsToTime(w.raw_seconds)}</td>
                  // <td>{formatSecondsToTime(w.handicapped_seconds)}</td>
                  // <td>{formatSecondsToTime(w.pace_seconds)}</td>
                  // <td>{w.stroke_rate}</td>
                  // <td>{w.heart_rate}</td>
                  // <td>
                    // <button className="btn btn-outline" style={{ padding: '0.2rem 0.5rem', fontSize: '0.78rem' }} onClick={() => setPocUrl(w.poc_image_url)}>
                      // Görsel
                    // </button>
                  // </td>
                // </tr>
              // ))}
            // </tbody>
          // </table>
        // </div>
      // </div>

      // <PocModal url={pocUrl} onClose={() => setPocUrl(null)} />
    // </div>
  // );
// }
