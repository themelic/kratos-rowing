import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export interface Profile {
  id: string;
  full_name: string;
  birth_year: number;
  gender: 'M' | 'F';
  role: 'athlete' | 'coach';
}

export interface Workout {
  id: string;
  user_id: string;
  workout_date: string;
  distance: 1000 | 2000 | 3000 | 5000;
  raw_seconds: number;
  handicapped_seconds: number;
  pace_seconds: number;
  stroke_rate: number;
  heart_rate: number;
  master_category: string;
  poc_image_url: string | null;
  created_at: string;
  profiles?: Pick<Profile, 'full_name' | 'birth_year' | 'gender'>;
}
