import { View, Text, FlatList, StyleSheet, RefreshControl, Animated } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useState, useEffect, useCallback, useRef } from 'react';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Post } from '@/types/database';
import { StoriesList } from '@/components/stories-list';
import { PostCard } from '@/components/post-card';
import { AppHeader } from '@/components/app-header';

export default function HomeScreen() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const scrollY = useRef(new Animated.Value(0)).current;
  const insets = useSafeAreaInsets();

  // Calculate actual header height: safeAreaTop + 8px padding + 44px button + 12px bottom padding
  const headerHeight = insets.top + 8 + 44 + 12;

  useEffect(() => {
    fetchFriendsPosts();

    // Set up real-time subscriptions
    const channel = supabase
      .channel('home-feed-changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'posts' },
        (payload) => {
          console.log('Post change detected:', payload);
          // Refresh posts when a post is added, updated, or deleted
          fetchFriendsPosts();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'likes' },
        (payload) => {
          console.log('Like change detected:', payload);
          // Update the specific post's like count
          handleLikeUpdate(payload);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'bookmarks' },
        (payload) => {
          console.log('Bookmark change detected:', payload);
          // Update the specific post's bookmark status
          handleBookmarkUpdate(payload);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'comments' },
        (payload) => {
          console.log('Comment change detected:', payload);
          // Update the specific post's comment count
          handleCommentUpdate(payload);
        }
      )
      .subscribe();

    // Set up interval to update "time ago" every minute
    const timeInterval = setInterval(() => {
      // Force re-render to update time ago displays
      setPosts(currentPosts => [...currentPosts]);
    }, 60000); // Update every 60 seconds

    return () => {
      supabase.removeChannel(channel);
      clearInterval(timeInterval);
    };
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

      // Get bookmark counts for each post
      const postsWithCounts = await Promise.all(
        data?.map(async (post) => {
          const { count: bookmarkCount } = await supabase
            .from('bookmarks')
            .select('*', { count: 'exact', head: true })
            .eq('post_id', post.id);

          return {
            ...post,
            is_liked: likedPostIds.has(post.id),
            is_bookmarked: bookmarkedPostIds.has(post.id),
            bookmarks_count: bookmarkCount || 0,
          };
        }) || []
      );

      setPosts(postsWithCounts);
    } catch (error) {
      console.error('Error fetching posts:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleLikeUpdate(payload: any) {
    // Fetch updated like count for the post
    const postId = payload.new?.post_id || payload.old?.post_id;
    if (!postId) return;

    const { count } = await supabase
      .from('likes')
      .select('*', { count: 'exact', head: true })
      .eq('post_id', postId);

    // Check if current user has liked this post
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: userLike } = await supabase
      .from('likes')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', user.id)
      .single();

    // Update the post's like count and user's like status
    setPosts(currentPosts =>
      currentPosts.map(post =>
        post.id === postId
          ? {
              ...post,
              likes_count: count || 0,
              is_liked: !!userLike
            }
          : post
      )
    );
  }

  async function handleBookmarkUpdate(payload: any) {
    const postId = payload.new?.post_id || payload.old?.post_id;
    if (!postId) return;

    // Fetch updated bookmark count for the post
    const { count } = await supabase
      .from('bookmarks')
      .select('*', { count: 'exact', head: true })
      .eq('post_id', postId);

    // Check if current user has bookmarked this post
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const { data: userBookmark } = await supabase
      .from('bookmarks')
      .select('id')
      .eq('post_id', postId)
      .eq('user_id', user.id)
      .single();

    // Update the post's bookmark count and user's bookmark status
    setPosts(currentPosts =>
      currentPosts.map(post =>
        post.id === postId
          ? {
              ...post,
              bookmarks_count: count || 0,
              is_bookmarked: !!userBookmark
            }
          : post
      )
    );
  }

  async function handleCommentUpdate(payload: any) {
    // Fetch updated comment count for the post
    const postId = payload.new?.post_id || payload.old?.post_id;
    if (!postId) return;

    const { count } = await supabase
      .from('comments')
      .select('*', { count: 'exact', head: true })
      .eq('post_id', postId);

    // Update the post's comment count
    setPosts(currentPosts =>
      currentPosts.map(post =>
        post.id === postId
          ? { ...post, comments_count: count || 0 }
          : post
      )
    );
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchFriendsPosts();
    setRefreshing(false);
  }, []);

  // Fade out stories when scrolling
  const storiesOpacity = scrollY.interpolate({
    inputRange: [0, 110],
    outputRange: [1, 0],
    extrapolate: 'clamp',
  });

  const storiesTranslateY = scrollY.interpolate({
    inputRange: [0, 110],
    outputRange: [0, -110],
    extrapolate: 'clamp',
  });

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <AppHeader />
        <StoriesList />
        <View style={styles.loadingContainer}>
          <Text style={styles.loadingText}>Loading your feed...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={[]}>
      {/* Fixed Header */}
      <View style={styles.fixedHeader}>
        <AppHeader />
      </View>

      {/* Fixed Stories with fade effect */}
      <Animated.View
        style={[
          styles.fixedStories,
          {
            top: headerHeight,
            opacity: storiesOpacity,
            transform: [{ translateY: storiesTranslateY }],
          }
        ]}
      >
        <StoriesList />
      </Animated.View>

      {/* Scrollable Posts */}
      <Animated.FlatList
        data={posts}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => <PostCard post={item} />}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#667eea"
          />
        }
        contentContainerStyle={[styles.listContent, { paddingTop: headerHeight + 110 + 20, paddingBottom: 20 + insets.bottom }]}
        showsVerticalScrollIndicator={false}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true }
        )}
        scrollEventThrottle={16}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#AEAEAE',
  },
  fixedHeader: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    backgroundColor: '#1F1F24',
  },
  fixedStories: {
    position: 'absolute',
    left: 0,
    right: 0,
    zIndex: 99,
    backgroundColor: '#1F1F24',
  },
  listContent: {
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
