import { View, Text, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { Profile as ProfileType } from '@/types/database';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { useAuth } from '@/contexts/auth-context';
import { UserAvatar } from '@/components/user-avatar';
import { Feather } from '@expo/vector-icons';

type FollowStatus = 'none' | 'following' | 'requested' | 'follows_you' | 'mutual';

export default function UserProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { profile: currentUserProfile } = useAuth();
  const [profile, setProfile] = useState<ProfileType | null>(null);
  const [loading, setLoading] = useState(true);
  const [postsCount, setPostsCount] = useState(0);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [followStatus, setFollowStatus] = useState<FollowStatus>('none');
  const [actionLoading, setActionLoading] = useState(false);

  const isOwnProfile = currentUserProfile?.id === id;

  useEffect(() => {
    if (id) {
      fetchProfile();
      fetchStats();
      if (!isOwnProfile) {
        fetchFollowStatus();
      }
    }
  }, [id]);

  async function fetchProfile() {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', id)
        .single();

      if (error) throw error;
      setProfile(data);
    } catch (error) {
      console.error('Error fetching profile:', error);
    } finally {
      setLoading(false);
    }
  }

  async function fetchStats() {
    try {
      // Fetch posts count
      const { count: posts } = await supabase
        .from('posts')
        .select('*', { count: 'exact', head: true })
        .eq('user_id', id);

      setPostsCount(posts || 0);

      // Fetch followers count
      const { count: followers } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('following_id', id);

      setFollowersCount(followers || 0);

      // Fetch following count
      const { count: following } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('follower_id', id);

      setFollowingCount(following || 0);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  }

  async function fetchFollowStatus() {
    if (!currentUserProfile?.id) return;

    try {
      const { data, error } = await supabase.rpc('get_follow_status', {
        current_user_id: currentUserProfile.id,
        target_user_id: id,
      });

      if (error) throw error;
      setFollowStatus(data as FollowStatus);
    } catch (error) {
      console.error('Error fetching follow status:', error);
    }
  }

  async function handleFollowAction() {
    if (!currentUserProfile?.id || actionLoading) return;

    setActionLoading(true);
    try {
      if (followStatus === 'none' || followStatus === 'follows_you') {
        // Follow user
        const { data, error } = await supabase.rpc('follow_user', {
          follower_user_id: currentUserProfile.id,
          following_user_id: id,
        });

        if (error) throw error;
        setFollowStatus(data as FollowStatus);
      } else {
        // Unfollow user
        await supabase.rpc('unfollow_user', {
          follower_user_id: currentUserProfile.id,
          following_user_id: id,
        });

        // Refresh follow status
        const { data: newStatus } = await supabase.rpc('get_follow_status', {
          current_user_id: currentUserProfile.id,
          target_user_id: id,
        });

        setFollowStatus(newStatus as FollowStatus);
      }

      // Refresh followers count
      const { count: followers } = await supabase
        .from('friendships')
        .select('*', { count: 'exact', head: true })
        .eq('following_id', id);

      setFollowersCount(followers || 0);
    } catch (error) {
      console.error('Error handling follow action:', error);
    } finally {
      setActionLoading(false);
    }
  }

  function renderFollowButton() {
    if (isOwnProfile) {
      return (
        <TouchableOpacity style={styles.editButton}>
          <Text style={styles.editButtonText}>Edit Profile</Text>
        </TouchableOpacity>
      );
    }

    let buttonText = 'Follow';
    let buttonStyle = styles.followButton;
    let textStyle = styles.followButtonText;
    let icon: 'user-plus' | 'user-check' | 'user-minus' | 'clock' = 'user-plus';
    let iconColor = '#fff';

    switch (followStatus) {
      case 'mutual':
        buttonText = 'Friends';
        buttonStyle = styles.friendsButton;
        textStyle = styles.friendsButtonText;
        icon = 'user-check';
        iconColor = '#4A9EFF';
        break;
      case 'following':
        buttonText = 'Following';
        buttonStyle = styles.followingButton;
        textStyle = styles.followingButtonText;
        icon = 'user-minus';
        iconColor = '#888';
        break;
      case 'requested':
        buttonText = 'Requested';
        buttonStyle = styles.requestedButton;
        textStyle = styles.requestedButtonText;
        icon = 'clock';
        iconColor = '#888';
        break;
      case 'follows_you':
        buttonText = 'Follow Back';
        buttonStyle = styles.followButton;
        textStyle = styles.followButtonText;
        icon = 'user-plus';
        iconColor = '#fff';
        break;
    }

    return (
      <TouchableOpacity
        style={[styles.actionButton, buttonStyle]}
        onPress={handleFollowAction}
        disabled={actionLoading}
      >
        {actionLoading ? (
          <ActivityIndicator size="small" color={iconColor} />
        ) : (
          <>
            <Feather name={icon} size={16} color={iconColor} />
            <Text style={textStyle}>{buttonText}</Text>
          </>
        )}
      </TouchableOpacity>
    );
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#667eea" />
        </View>
      </SafeAreaView>
    );
  }

  if (!profile) {
    return (
      <SafeAreaView style={styles.container} edges={['top']}>
        <View style={styles.loadingContainer}>
          <Text style={styles.errorText}>User not found</Text>
        </View>
      </SafeAreaView>
    );
  }

  const getMembershipBadge = () => {
    if (profile?.membership === 'moofone') {
      return { text: 'MoofOne', color: '#FFD700', icon: 'star.fill' };
    } else if (profile?.membership === 'moofzone_plus') {
      return { text: 'MoofZone+', color: '#667eea', icon: 'plus.circle.fill' };
    }
    return null;
  };

  const membershipBadge = getMembershipBadge();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>@{profile.username}</Text>
        <View style={styles.placeholder} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarContainer}>
            <View style={styles.avatarBorder}>
              <UserAvatar
                avatarUrl={profile.avatar_url}
                username={profile.username}
                userId={profile.id}
                size={114}
              />
            </View>
            {membershipBadge && (
              <View style={[styles.membershipBadge, { backgroundColor: membershipBadge.color }]}>
                <IconSymbol name={membershipBadge.icon as any} size={16} color="#000" />
              </View>
            )}
          </View>

          <View style={styles.nameContainer}>
            <View style={styles.nameRow}>
              <Text style={styles.fullName}>{profile.full_name || profile.username}</Text>
              {profile.verified && (
                <IconSymbol name="checkmark.seal.fill" size={20} color="#667eea" />
              )}
            </View>
            <Text style={styles.username}>@{profile.username}</Text>
            {membershipBadge && (
              <View style={styles.membershipTag}>
                <Text style={[styles.membershipText, { color: membershipBadge.color }]}>
                  {membershipBadge.text}
                </Text>
              </View>
            )}
          </View>

          {profile.bio && (
            <Text style={styles.bio}>{profile.bio}</Text>
          )}

          {/* Stats */}
          <View style={styles.stats}>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{postsCount}</Text>
              <Text style={styles.statLabel}>Posts</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{followersCount}</Text>
              <Text style={styles.statLabel}>Followers</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statNumber}>{followingCount}</Text>
              <Text style={styles.statLabel}>Following</Text>
            </View>
          </View>

          {/* Action Button */}
          <View style={styles.actions}>
            {renderFollowButton()}
            {!isOwnProfile && (
              <TouchableOpacity style={styles.messageButton}>
                <Feather name="message-circle" size={20} color="#fff" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Posts Grid - TODO: Add user posts */}
        <View style={styles.postsSection}>
          <Text style={styles.sectionTitle}>Posts</Text>
          <View style={styles.emptyPosts}>
            <Feather name="grid" size={48} color="#444" />
            <Text style={styles.emptyText}>No posts yet</Text>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1F1F24',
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
  },
  placeholder: {
    width: 32,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: '#888',
    fontSize: 16,
  },
  profileHeader: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  avatarContainer: {
    alignSelf: 'center',
    marginBottom: 16,
    position: 'relative',
  },
  avatarBorder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: '#667eea',
    padding: 0,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  membershipBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 32,
    height: 32,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#1F1F24',
  },
  nameContainer: {
    alignItems: 'center',
    marginBottom: 12,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  fullName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
  },
  username: {
    fontSize: 14,
    color: '#888',
    marginTop: 2,
  },
  membershipTag: {
    marginTop: 8,
    paddingHorizontal: 12,
    paddingVertical: 4,
    backgroundColor: '#2a2a2a',
    borderRadius: 30,
  },
  membershipText: {
    fontSize: 12,
    fontWeight: '600',
  },
  bio: {
    fontSize: 14,
    color: '#ccc',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 20,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 20,
    paddingVertical: 16,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#2a2a2a',
  },
  statItem: {
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#fff',
  },
  statLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 30,
    gap: 6,
  },
  editButton: {
    flex: 1,
    backgroundColor: '#667eea',
    paddingVertical: 12,
    borderRadius: 30,
    alignItems: 'center',
  },
  editButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  followButton: {
    backgroundColor: '#667eea',
  },
  followButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  followingButton: {
    backgroundColor: '#2A2A2F',
    borderWidth: 1,
    borderColor: '#444',
  },
  followingButtonText: {
    color: '#888',
    fontSize: 14,
    fontWeight: '600',
  },
  requestedButton: {
    backgroundColor: '#2A2A2F',
    borderWidth: 1,
    borderColor: '#444',
  },
  requestedButtonText: {
    color: '#888',
    fontSize: 14,
    fontWeight: '600',
  },
  friendsButton: {
    backgroundColor: '#2A2A2F',
    borderWidth: 1,
    borderColor: '#4A9EFF',
  },
  friendsButtonText: {
    color: '#4A9EFF',
    fontSize: 14,
    fontWeight: '600',
  },
  messageButton: {
    width: 44,
    backgroundColor: '#2a2a2a',
    paddingVertical: 12,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postsSection: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
  },
  emptyPosts: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    gap: 16,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
  },
});
