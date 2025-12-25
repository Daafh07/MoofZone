import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { Post } from '@/types/database';
import { PostCard } from '@/components/post-card';
import { IconSymbol } from '@/components/ui/icon-symbol';

/**
 * Mixed Zone - The "For You Page" with engagement-based algorithm
 *
 * Algorithm factors:
 * 1. Recent posts (last 7 days weighted higher)
 * 2. Engagement (likes + comments)
 * 3. Posts from friends weighted slightly higher
 * 4. Diversity of zones
 */
export default function MixedZoneScreen() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchMixedFeed();
  }, []);

  async function fetchMixedFeed() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get user's following list
      const { data: following } = await supabase
        .from('friendships')
        .select('following_id')
        .eq('follower_id', user.id);

      const followingIds = new Set(following?.map(f => f.following_id) || []);

      // Fetch recent posts from the last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data, error } = await supabase
        .from('posts')
        .select(`
          *,
          profiles (*),
          zones (*)
        `)
        .gte('created_at', thirtyDaysAgo.toISOString())
        .order('created_at', { ascending: false })
        .limit(100); // Fetch more posts for better algorithm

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

      // Apply engagement algorithm
      const scoredPosts = data?.map(post => {
        const postDate = new Date(post.created_at);
        const daysOld = (Date.now() - postDate.getTime()) / (1000 * 60 * 60 * 24);

        // Recency score (higher for recent posts)
        const recencyScore = Math.max(0, 10 - daysOld);

        // Engagement score
        const engagementScore = post.likes_count * 2 + post.comments_count * 3;

        // Friend bonus
        const friendBonus = followingIds.has(post.user_id) ? 5 : 0;

        // Calculate total score
        const totalScore = recencyScore * 0.4 + engagementScore * 0.4 + friendBonus * 0.2;

        return {
          ...post,
          is_liked: likedPostIds.has(post.id),
          is_bookmarked: bookmarkedPostIds.has(post.id),
          _score: totalScore,
        };
      }) || [];

      // Sort by score and add zone diversity
      const sortedPosts = scoredPosts.sort((a, b) => b._score - a._score);

      // Ensure diversity: don't show more than 2 consecutive posts from same zone
      const diversifiedPosts: typeof sortedPosts = [];
      const recentZones: string[] = [];

      for (const post of sortedPosts) {
        const zoneId = post.zone_id;
        const lastTwoZones = recentZones.slice(-2);

        // If last 2 posts were from the same zone, skip similar zone posts temporarily
        if (lastTwoZones.length === 2 && lastTwoZones.every(z => z === zoneId)) {
          continue;
        }

        diversifiedPosts.push(post);
        recentZones.push(zoneId);

        if (diversifiedPosts.length >= 20) break; // Limit to 20 posts
      }

      setPosts(diversifiedPosts);
    } catch (error) {
      console.error('Error fetching mixed feed:', error);
    } finally {
      setLoading(false);
    }
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchMixedFeed();
    setRefreshing(false);
  }, []);

  const renderHeader = () => (
    <View style={styles.headerInfo}>
      <IconSymbol name="sparkles" size={24} color="#667eea" />
      <Text style={styles.headerText}>Your personalized feed</Text>
    </View>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.header}>
          <Text style={styles.logo}>Mixed Zone</Text>
        </View>
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Curating your feed...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.logo}>Mixed Zone</Text>
        <TouchableOpacity style={styles.iconButton}>
          <IconSymbol name="slider.horizontal.3" size={24} color="#fff" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PostCard post={item} />}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <IconSymbol name="sparkles" size={64} color="#333" />
            <Text style={styles.emptyText}>No posts to show yet</Text>
            <Text style={styles.emptySubtext}>
              Follow more people to see their posts here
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
    borderBottomColor: '#1a1a1a',
  },
  logo: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  iconButton: {
    padding: 4,
  },
  headerInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#0a0a0a',
    borderBottomWidth: 1,
    borderBottomColor: '#1a1a1a',
  },
  headerText: {
    fontSize: 14,
    color: '#888',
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
