'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';

export default function Navbar() {
  const router = useRouter();
  const [loggedIn, setLoggedIn] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setLoggedIn(!!data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_e, session) => {
      setLoggedIn(!!session);
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.push('/login');
  }

  return (
    <nav className="navbar">
      <Link href="/">KRATOS AYVALIK</Link>
      <div className="nav-links">
        <Link href="/">Liderlik</Link>
        {loggedIn ? (
          <>
            <Link href="/dashboard">Panelim</Link>
            <button onClick={handleLogout} className="btn btn-primary" style={{ padding: '0.35rem 0.7rem' }}>
              Çıkış
            </button>
          </>
        ) : (
          <Link href="/login" className="btn btn-primary" style={{ padding: '0.35rem 0.7rem' }}>
            Giriş
          </Link>
        )}
      </div>
    </nav>
  );
}
