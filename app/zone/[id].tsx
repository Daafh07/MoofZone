import { View, Text, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect, useCallback } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Post } from '@/types/database';
import { PostCard } from '@/components/post-card';
import { IconSymbol } from '@/components/ui/icon-symbol';

type FeedMode = 'friends' | 'explore';

export default function ZoneFeedScreen() {
  const { id, name } = useLocalSearchParams<{ id: string; name: string }>();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feedMode, setFeedMode] = useState<FeedMode>('friends');

  useEffect(() => {
    fetchZonePosts();
  }, [feedMode, id]);

  async function fetchZonePosts() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      let query = supabase
        .from('posts')
        .select(`
          *,
          profiles (*),
          zones (*)
        `)
        .eq('zone_id', id)
        .order('created_at', { ascending: false })
        .limit(20);

      if (feedMode === 'friends') {
        // Get user's following list
        const { data: following } = await supabase
          .from('friendships')
          .select('following_id')
          .eq('follower_id', user.id);

        const followingIds = following?.map(f => f.following_id) || [];
        query = query.in('user_id', [...followingIds, user.id]);
      }

      const { data, error } = await query;

      if (error) throw error;

      // Check which posts are liked and bookmarked by current user
      const { data: likes } = await supabase
        .from('likes')
        .select('post_id')
        .eq('user_id', user.id)
        .in('post_id', data?.map(p => p.id) || []);

      const likedPostIds = new Set(likes?.map(l => l.post_id) || []);

      const { data: bookmarks } = await supabase
        .from('bookmarks')
        .select('post_id')
        .eq('user_id', user.id)
        .in('post_id', data?.map(p => p.id) || []);

      const bookmarkedPostIds = new Set(bookmarks?.map(b => b.post_id) || []);

      const postsWithStatus = data?.map(post => ({
        ...post,
        is_liked: likedPostIds.has(post.id),
        is_bookmarked: bookmarkedPostIds.has(post.id),
      })) || [];

      setPosts(postsWithStatus);
    } catch (error) {
      console.error('Error fetching zone posts:', error);
    } finally {
      setLoading(false);
    }
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchZonePosts();
    setRefreshing(false);
  }, [feedMode, id]);

  const renderHeader = () => (
    <View style={styles.headerContainer}>
      <View style={styles.modeSelector}>
        <TouchableOpacity
          style={[styles.modeButton, feedMode === 'friends' && styles.modeButtonActive]}
          onPress={() => setFeedMode('friends')}
        >
          <Text style={[styles.modeText, feedMode === 'friends' && styles.modeTextActive]}>
            Friends
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.modeButton, feedMode === 'explore' && styles.modeButtonActive]}
          onPress={() => setFeedMode('explore')}
        >
          <Text style={[styles.modeText, feedMode === 'explore' && styles.modeTextActive]}>
            Explore
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <IconSymbol name="chevron.left" size={28} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.title}>{name} Zone</Text>
        <View style={styles.placeholder} />
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading posts...</Text>
        </View>
      ) : (
        <FlatList
          data={posts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <PostCard post={item} />}
          ListHeaderComponent={renderHeader}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <IconSymbol name="photo.on.rectangle" size={64} color="#333" />
              <Text style={styles.emptyText}>No posts in this zone yet</Text>
              <Text style={styles.emptySubtext}>
                {feedMode === 'friends'
                  ? 'Try switching to Explore mode'
                  : 'Be the first to post!'}
              </Text>
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor="#667eea"
            />
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  backButton: {
    padding: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  placeholder: {
    width: 36,
  },
  headerContainer: {
    paddingVertical: 12,
  },
  modeSelector: {
    flexDirection: 'row',
    backgroundColor: '#1a1a1a',
    borderRadius: 30,
    padding: 4,
    marginHorizontal: 16,
  },
  modeButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderRadius: 30,
    alignItems: 'center',
  },
  modeButtonActive: {
    backgroundColor: '#667eea',
  },
  modeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#888',
  },
  modeTextActive: {
    color: '#fff',
  },
  listContent: {
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: '#888',
    fontSize: 16,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginTop: 16,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#888',
  },
});
