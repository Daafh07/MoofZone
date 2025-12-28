import { View, Text, TextInput, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { Feather } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { UserAvatar } from '@/components/user-avatar';

interface User {
  id: string;
  username: string;
  full_name: string;
  avatar_url?: string;
  verified: boolean;
  is_private?: boolean;
  follow_status?: 'none' | 'following' | 'requested' | 'follows_you' | 'mutual';
}

export default function SearchScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    getCurrentUser();
  }, []);

  useEffect(() => {
    if (searchQuery.trim().length >= 2) {
      searchUsers();
    } else {
      setUsers([]);
    }
  }, [searchQuery]);

  async function getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      setCurrentUserId(user.id);
    }
  }

  async function searchUsers() {
    if (!currentUserId) return;

    setLoading(true);
    try {
      // Search for users by username or full_name
      const { data: searchResults, error } = await supabase
        .from('profiles')
        .select('id, username, full_name, avatar_url, verified, is_private')
        .or(`username.ilike.%${searchQuery}%,full_name.ilike.%${searchQuery}%`)
        .neq('id', currentUserId) // Exclude current user
        .limit(20);

      if (error) throw error;

      if (searchResults) {
        // Get follow statuses for all users using RPC function
        const usersWithStatus = await Promise.all(
          searchResults.map(async (user) => {
            const { data: status } = await supabase.rpc('get_follow_status', {
              current_user_id: currentUserId,
              target_user_id: user.id,
            });

            return {
              ...user,
              follow_status: status as User['follow_status'] || 'none',
            };
          })
        );

        setUsers(usersWithStatus);
      }
    } catch (error) {
      console.error('Error searching users:', error);
    } finally {
      setLoading(false);
    }
  }

  async function followUser(userId: string) {
    if (!currentUserId) return;

    try {
      const { data: status, error } = await supabase.rpc('follow_user', {
        follower_user_id: currentUserId,
        following_user_id: userId,
      });

      if (error) throw error;

      // Update local state with the returned status ('following' or 'requested')
      setUsers(prev =>
        prev.map(user =>
          user.id === userId
            ? { ...user, follow_status: status as User['follow_status'] }
            : user
        )
      );
    } catch (error) {
      console.error('Error following user:', error);
    }
  }

  async function unfollowUser(userId: string) {
    if (!currentUserId) return;

    try {
      const { error } = await supabase.rpc('unfollow_user', {
        follower_user_id: currentUserId,
        following_user_id: userId,
      });

      if (error) throw error;

      // Refresh follow status after unfollowing
      const { data: newStatus } = await supabase.rpc('get_follow_status', {
        current_user_id: currentUserId,
        target_user_id: userId,
      });

      // Update local state
      setUsers(prev =>
        prev.map(user =>
          user.id === userId
            ? { ...user, follow_status: newStatus as User['follow_status'] || 'none' }
            : user
        )
      );
    } catch (error) {
      console.error('Error unfollowing user:', error);
    }
  }

  function renderActionButton(user: User) {
    const handlePress = (action: () => void) => (e: any) => {
      e.stopPropagation();
      action();
    };

    switch (user.follow_status) {
      case 'mutual':
        return (
          <TouchableOpacity
            style={[styles.actionButton, styles.friendsButton]}
            onPress={handlePress(() => unfollowUser(user.id))}
          >
            <Feather name="user-check" size={16} color="#4A9EFF" />
            <Text style={styles.friendsButtonText}>Friends</Text>
          </TouchableOpacity>
        );

      case 'following':
        return (
          <TouchableOpacity
            style={[styles.actionButton, styles.followingButton]}
            onPress={handlePress(() => unfollowUser(user.id))}
          >
            <Feather name="user-minus" size={16} color="#888" />
            <Text style={styles.followingButtonText}>Following</Text>
          </TouchableOpacity>
        );

      case 'requested':
        return (
          <TouchableOpacity
            style={[styles.actionButton, styles.pendingButton]}
            onPress={handlePress(() => unfollowUser(user.id))}
          >
            <Feather name="clock" size={16} color="#888" />
            <Text style={styles.pendingButtonText}>Requested</Text>
          </TouchableOpacity>
        );

      case 'follows_you':
        return (
          <TouchableOpacity
            style={[styles.actionButton, styles.followBackButton]}
            onPress={handlePress(() => followUser(user.id))}
          >
            <Feather name="user-plus" size={16} color="#fff" />
            <Text style={styles.followBackButtonText}>Follow Back</Text>
          </TouchableOpacity>
        );

      default:
        return (
          <TouchableOpacity
            style={[styles.actionButton, styles.followButton]}
            onPress={handlePress(() => followUser(user.id))}
          >
            <Feather name="user-plus" size={16} color="#fff" />
            <Text style={styles.followButtonText}>Follow</Text>
          </TouchableOpacity>
        );
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Find Friends</Text>
      </View>

      <View style={styles.searchContainer}>
        <Feather name="search" size={20} color="#888" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search users..."
          placeholderTextColor="#666"
          value={searchQuery}
          onChangeText={setSearchQuery}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Feather name="x" size={20} color="#888" />
          </TouchableOpacity>
        )}
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#667eea" />
        </View>
      ) : (
        <FlatList
          data={users}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.userItem}
              onPress={() => router.push(`/user/${item.id}`)}
            >
              <UserAvatar
                avatarUrl={item.avatar_url}
                username={item.username}
                userId={item.id}
                size={48}
              />
              <View style={styles.userInfo}>
                <View style={styles.usernameRow}>
                  <Text style={styles.username}>@{item.username}</Text>
                  {item.verified && (
                    <View style={styles.verifiedBadge}>
                      <Feather name="check" size={10} color="#fff" />
                    </View>
                  )}
                </View>
                {item.full_name && (
                  <Text style={styles.fullName}>{item.full_name}</Text>
                )}
              </View>
              {renderActionButton(item)}
            </TouchableOpacity>
          )}
          ListEmptyComponent={
            searchQuery.trim().length >= 2 ? (
              <View style={styles.emptyContainer}>
                <Feather name="users" size={48} color="#444" />
                <Text style={styles.emptyText}>No users found</Text>
              </View>
            ) : (
              <View style={styles.emptyContainer}>
                <Feather name="search" size={48} color="#444" />
                <Text style={styles.emptyText}>Search for users by username</Text>
              </View>
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#18181B',
  },
  header: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: '700',
    color: '#fff',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2F',
    marginHorizontal: 20,
    marginVertical: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 30,
    gap: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: '#fff',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  userItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  userInfo: {
    flex: 1,
    gap: 4,
  },
  usernameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  username: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  verifiedBadge: {
    width: 16,
    height: 16,
    borderRadius: 30,
    backgroundColor: '#4A9EFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fullName: {
    fontSize: 14,
    color: '#888',
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 30,
    gap: 6,
  },
  followButton: {
    backgroundColor: '#667eea',
  },
  followButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  followBackButton: {
    backgroundColor: '#667eea',
  },
  followBackButtonText: {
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
  pendingButton: {
    backgroundColor: '#2A2A2F',
    borderWidth: 1,
    borderColor: '#444',
  },
  pendingButtonText: {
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
  emptyContainer: {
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
