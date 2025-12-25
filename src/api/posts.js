import { supabase } from '../lib/supabase';

export async function fetchPosts({ limit = 10, offset = 0 } = {}) {
  const { data, error } = await supabase
    .from('posts')
    .select(`*, profiles:profiles(id, username, full_name, avatar_url), zones(*)`)
    .order('created_at', { ascending: false })
    .range(offset, offset + limit - 1);

  if (error) throw error;
  return data;
}

export async function isLiked({ postId, userId }) {
  let uid = userId;
  if (!uid) {
    try {
      const { data: userData } = await supabase.auth.getUser();
      uid = userData?.user?.id;
    } catch (e) {
      // ignore
    }
  }
  if (!uid) return false;

  const { data, error } = await supabase.from('likes').select('*').eq('post_id', postId).eq('user_id', uid).limit(1);
  if (error) return false;
  return Array.isArray(data) && data.length > 0;
}

export async function toggleLike({ postId, userId }) {
  let uid = userId;
  if (!uid) {
    const { data: userData, error: userErr } = await supabase.auth.getUser();
    if (userErr) throw userErr;
    uid = userData?.user?.id;
  }
  if (!uid) throw new Error('Not authenticated');

  // check if like exists
  const { data: existingData, error: getErr } = await supabase
    .from('likes')
    .select('*')
    .eq('post_id', postId)
    .eq('user_id', uid)
    .limit(1);

  if (getErr) throw getErr;

  if (existingData && existingData.length > 0) {
    const existing = existingData[0];
    const { error } = await supabase.from('likes').delete().eq('id', existing.id);
    if (error) throw error;
    return { liked: false };
  } else {
    const { error } = await supabase.from('likes').insert({ post_id: postId, user_id: uid });
    if (error) throw error;
    return { liked: true };
  }
}
