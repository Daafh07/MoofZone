import { View, Text, FlatList, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect, useCallback } from 'react';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Post } from '@/types/database';
import { StoriesList } from '@/components/stories-list';
import { PostCard } from '@/components/post-card';
import { IconSymbol } from '@/components/ui/icon-symbol';

export default function HomeScreen() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    fetchFriendsPosts();
  }, []);

  async function fetchFriendsPosts() {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Get user's following list
      const { data: following } = await supabase
        .from('friendships')
        .select('following_id')
        .eq('follower_id', user.id);

      const followingIds = following?.map(f => f.following_id) || [];

      // Fetch posts from friends and self
      const { data, error } = await supabase
        .from('posts')
        .select(`
          *,
          profiles (*),
          zones (*)
        `)
        .in('user_id', [...followingIds, user.id])
        .order('created_at', { ascending: false })
        .limit(20);

      if (error) throw error;

      // Check which posts are liked by current user
      const { data: likes } = await supabase
        .from('likes')
        .select('post_id')
        .eq('user_id', user.id)
        .in('post_id', data?.map(p => p.id) || []);

      const likedPostIds = new Set(likes?.map(l => l.post_id) || []);

      // Check which posts are bookmarked by current user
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
      console.error('Error fetching posts:', error);
    } finally {
      setLoading(false);
    }
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFriendsPosts();
    setRefreshing(false);
  }, []);

  const renderHeader = () => (
    <>
      <View style={styles.header}>
        <TouchableOpacity style={styles.iconButton}>
          <IconSymbol name="bell" size={26} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.logo}>MoofZone</Text>
        <TouchableOpacity style={styles.iconButton}>
          <IconSymbol name="magnifyingglass" size={26} color="#fff" />
        </TouchableOpacity>
      </View>
      <StoriesList />
    </>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        {renderHeader()}
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading your feed...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PostCard post={item} />}
        ListHeaderComponent={renderHeader}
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
    backgroundColor: '#AEAEAE',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#1F1F24',
  },
  logo: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    flex: 1,
    textAlign: 'center',
  },
  iconButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingBottom: 20,
    backgroundColor: '#AEAEAE',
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
});
