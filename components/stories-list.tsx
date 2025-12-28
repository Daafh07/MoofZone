import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { Story, Profile } from '@/types/database';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

interface StoryWithProfile extends Story {
  profiles: Profile;
}

export function StoriesList() {
  const [stories, setStories] = useState<StoryWithProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStories();
  }, []);

  async function fetchStories() {
    try {
      // Get user's following list
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: following } = await supabase
        .from('friendships')
        .select('following_id')
        .eq('follower_id', user.id);

      const followingIds = following?.map(f => f.following_id) || [];

      // Fetch active stories from friends (including own stories)
      const { data, error } = await supabase
        .from('stories')
        .select(`
          *,
          profiles (*)
        `)
        .in('user_id', [...followingIds, user.id])
        .gt('expires_at', new Date().toISOString())
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Group stories by user - show only the first story per user
      const userStories = new Map<string, StoryWithProfile>();
      data?.forEach((story: any) => {
        if (!userStories.has(story.user_id)) {
          userStories.set(story.user_id, story);
        }
      });

      setStories(Array.from(userStories.values()));
    } catch (error) {
      console.error('Error fetching stories:', error);
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.container}>
        <Text style={styles.loadingText}>Loading stories...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Add Your Story button */}
        <TouchableOpacity style={styles.storyContainer}>
          <View style={styles.addStoryCircle}>
            <View style={styles.addStoryPlus}>
              <Text style={styles.plusText}>+</Text>
            </View>
          </View>
          <Text style={styles.username}>Your Story</Text>
        </TouchableOpacity>

        {/* Friends' stories */}
        {stories.map((story) => (
          <TouchableOpacity key={story.id} style={styles.storyContainer}>
            <LinearGradient
              colors={['#B200FF', '#764ba2', '#B200FF']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.gradientRing}
            >
              <View style={styles.storyImageContainer}>
                <Image
                  source={{ uri: story.profiles.avatar_url || 'https://via.placeholder.com/100' }}
                  style={styles.storyImage}
                  contentFit="cover"
                />
              </View>
            </LinearGradient>
            <Text style={styles.username} numberOfLines={1}>
              {story.profiles.username}
            </Text>
            {story.profiles.membership === 'moofone' && (
              <View style={styles.newBadge}>
                <Text style={styles.newBadgeText}>NEW</Text>
              </View>
            )}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 110,
    backgroundColor: '#1F1F24',
  },
  scrollContent: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 12,
  },
  loadingText: {
    color: '#888',
    textAlign: 'center',
    marginTop: 40,
  },
  storyContainer: {
    alignItems: 'center',
    width: 70,
  },
  gradientRing: {
    width: 68,
    height: 68,
    borderRadius: 34,
    padding: 2,
    marginBottom: 4,
  },
  storyImageContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    overflow: 'hidden',
    borderWidth: 3,
    borderColor: '#1F1F24',
  },
  storyImage: {
    width: '100%',
    height: '100%',
  },
  addStoryCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#2a2a2a',
    borderWidth: 2,
    borderColor: '#444',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  addStoryPlus: {
    width: 24,
    height: 24,
    borderRadius: 30,
    backgroundColor: '#667eea',
    justifyContent: 'center',
    alignItems: 'center',
  },
  plusText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: -2,
  },
  username: {
    color: '#fff',
    fontSize: 11,
    marginTop: 2,
    width: '100%',
    textAlign: 'center',
  },
  newBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    backgroundColor: '#667eea',
    borderRadius: 30,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  newBadgeText: {
    color: '#fff',
    fontSize: 8,
    fontWeight: 'bold',
  },
});
