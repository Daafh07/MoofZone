import { supabase } from '../lib/supabase';

export async function fetchStories() {
  const { data, error } = await supabase
    .from('stories')
    .select(`*, profiles:profiles(id, username, full_name, avatar_url)`)
    .order('created_at', { ascending: false })
    .limit(20);

  if (error) throw error;
  return data;
}
