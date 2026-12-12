'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';

export default function RegisterPage() {
  const router = useRouter();
  const [inviteCode, setInviteCode] = useState('');
  const [fullName, setFullName] = useState('');
  const [birthYear, setBirthYear] = useState('1985');
  const [gender, setGender] = useState<'M' | 'F'>('M');
  const [role, setRole] = useState<'athlete' | 'coach'>('athlete');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

//  async function handleSubmit(e: React.FormEvent) {
//    e.preventDefault();
//    setError('');

//    if (inviteCode.trim() !== process.env.NEXT_PUBLIC_CLUB_INVITE_CODE) {
//      setError('Kulüp davet kodu hatalı.');
//      return;
//    }

//    setLoading(true);
//    const { data, error: signUpError } = await supabase.auth.signUp({ email, password });
//
//    if (signUpError || !data.user) {
//      setError(signUpError?.message || 'Kayıt başarısız.');
//      setLoading(false);
//      return;
//    }

//    const { error: profileError } = await supabase.from('profiles').insert({
//      id: data.user.id,
//      full_name: fullName.trim(),
//      birth_year: parseInt(birthYear, 10),
//      gender,
//      role,
//    });

//    if (profileError) {
//      setError(profileError.message);
//      setLoading(false);
//      return;
//    }

//    router.push('/dashboard');
//  }
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    if (inviteCode.trim() !== process.env.NEXT_PUBLIC_CLUB_INVITE_CODE) {
      setError('Kulüp davet kodu hatalı.');
      return;
    }

    setLoading(true);
    const { data, error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          birth_year: parseInt(birthYear, 10),
          gender,
          role,
        },
      },
    });

    if (signUpError || !data.user) {
      setError(signUpError?.message || 'Kayıt başarısız.');
      setLoading(false);
      return;
    }

    router.push('/dashboard');
  }

  return (
    <div className="card" style={{ maxWidth: '440px', margin: '1.5rem auto' }}>
      <h2 style={{ marginBottom: '1rem', color: 'var(--navy-primary)' }}>Kulüp Kaydı</h2>
      {error && <p className="error-msg">{error}</p>}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Kulüp Davet Kodu</label>
          <input required value={inviteCode} onChange={(e) => setInviteCode(e.target.value)} placeholder="Davet kodu" />
        </div>
        <div className="form-group">
          <label>Ad Soyad</label>
          <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Adınız Soyadınız" />
        </div>
        <div className="form-grid">
          <div className="form-group">
            <label>Doğum Yılı</label>
            <input type="number" required min="1930" max="2015" value={birthYear} onChange={(e) => setBirthYear(e.target.value)} />
          </div>
          <div className="form-group">
            <label>Cinsiyet (1x Tablosu)</label>
            <select value={gender} onChange={(e) => setGender(e.target.value as 'M' | 'F')}>
              <option value="M">Erkek</option>
              <option value="F">Kadın</option>
            </select>
          </div>
        </div>
        <div className="form-group" style="display: none;">
          <label>Rol</label>
          <select value={role} onChange={(e) => setRole(e.target.value as 'athlete' | 'coach')}>
            <option value="athlete">Sporcu</option>
            <option value="coach">Antrenör / Yönetici</option>
          </select>
        </div>
        <div className="form-group">
          <label>E-posta</label>
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div className="form-group">
          <label>Şifre</label>
          <input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>
        <button className="btn btn-primary" style={{ width: '100%' }} disabled={loading}>
          {loading ? 'Kaydediliyor...' : 'Kayıt Ol'}
        </button>
      </form>
      <p style={{ marginTop: '1rem', fontSize: '0.88rem' }}>
        Zaten üye misin? <Link href="/login" style={{ color: 'var(--sea-blue)' }}>Giriş Yap</Link>
      </p>
    </div>
  );
}
