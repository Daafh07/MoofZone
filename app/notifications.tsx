import { View, Text, FlatList, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useState, useEffect } from 'react';
import { Feather } from '@expo/vector-icons';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { UserAvatar } from '@/components/user-avatar';

interface FriendRequest {
  id: string;
  sender_id: string;
  created_at: string;
  profiles: {
    username: string;
    full_name: string;
    avatar_url?: string;
    verified: boolean;
  };
}

export default function NotificationsScreen() {
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  useEffect(() => {
    getCurrentUser();
  }, []);

  useEffect(() => {
    if (currentUserId) {
      fetchFriendRequests();

      // Set up real-time subscription for new friend requests
      const channel = supabase
        .channel('friend_requests')
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'friend_requests',
            filter: `receiver_id=eq.${currentUserId}`,
          },
          () => {
            fetchFriendRequests();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [currentUserId]);

  async function getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    if (user) {
      setCurrentUserId(user.id);
    }
  }

  async function fetchFriendRequests() {
    if (!currentUserId) return;

    try {
      // First, get all pending friend requests
      const { data: requests, error: requestsError } = await supabase
        .from('friend_requests')
        .select('id, sender_id, created_at')
        .eq('receiver_id', currentUserId)
        .eq('status', 'pending')
        .order('created_at', { ascending: false });

      if (requestsError) throw requestsError;

      if (!requests || requests.length === 0) {
        setFriendRequests([]);
        setLoading(false);
        return;
      }

      // Then, get profile info for each sender
      const senderIds = requests.map(req => req.sender_id);
      const { data: profiles, error: profilesError } = await supabase
        .from('profiles')
        .select('id, username, full_name, avatar_url, verified')
        .in('id', senderIds);

      if (profilesError) throw profilesError;

      // Combine the data
      const requestsWithProfiles = requests.map(req => {
        const profile = profiles?.find(p => p.id === req.sender_id);
        return {
          ...req,
          profiles: profile || {
            username: 'Unknown',
            full_name: 'Unknown User',
            avatar_url: null,
            verified: false,
          },
        };
      });

      setFriendRequests(requestsWithProfiles);
    } catch (error) {
      console.error('Error fetching friend requests:', error);
    } finally {
      setLoading(false);
    }
  }

  async function acceptFriendRequest(requestId: string, senderId: string) {
    if (!currentUserId) return;

    try {
      // Try to use RPC function if it exists
      const { error: rpcError } = await supabase.rpc('accept_friend_request', {
        request_id: requestId,
        sender_user_id: senderId,
        receiver_user_id: currentUserId,
      });

      if (rpcError) {
        // If RPC doesn't exist, fall back to manual approach
        console.log('RPC not available, using manual approach');

        // Update the request status to accepted
        const { error: updateError } = await supabase
          .from('friend_requests')
          .update({ status: 'accepted', updated_at: new Date().toISOString() })
          .eq('id', requestId);

        if (updateError) throw updateError;

        // Try to create friendships - if RLS blocks it, we'll just update the request status
        try {
          await supabase.from('friendships').insert({
            follower_id: currentUserId,
            following_id: senderId,
          });
          await supabase.from('friendships').insert({
            follower_id: senderId,
            following_id: currentUserId,
          });
        } catch (friendshipError) {
          console.log('Could not create friendships due to RLS, but request was accepted');
        }
      }

      // Remove from local state
      setFriendRequests(prev => prev.filter(req => req.id !== requestId));
    } catch (error) {
      console.error('Error accepting friend request:', error);
    }
  }

  async function declineFriendRequest(requestId: string) {
    try {
      // Update the request status to declined (or delete it)
      const { error } = await supabase
        .from('friend_requests')
        .delete()
        .eq('id', requestId);

      if (error) throw error;

      // Remove from local state
      setFriendRequests(prev => prev.filter(req => req.id !== requestId));
    } catch (error) {
      console.error('Error declining friend request:', error);
    }
  }

  function getTimeAgo(dateString: string): string {
    const date = new Date(dateString);
    const now = new Date();
    const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);

    if (seconds < 60) return 'just now';
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    if (seconds < 604800) return `${Math.floor(seconds / 86400)}d ago`;
    return `${Math.floor(seconds / 604800)}w ago`;
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Feather name="arrow-left" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notifications</Text>
        <View style={styles.placeholder} />
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#667eea" />
        </View>
      ) : (
        <FlatList
          data={friendRequests}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          renderItem={({ item }) => (
            <View style={styles.requestItem}>
              <UserAvatar
                avatarUrl={item.profiles?.avatar_url}
                username={item.profiles?.username}
                userId={item.sender_id}
                size={56}
              />
              <View style={styles.requestInfo}>
                <View style={styles.usernameRow}>
                  <Text style={styles.username}>@{item.profiles?.username}</Text>
                  {item.profiles?.verified && (
                    <View style={styles.verifiedBadge}>
                      <Feather name="check" size={10} color="#fff" />
                    </View>
                  )}
                </View>
                <Text style={styles.requestText}>wants to be your friend</Text>
                <Text style={styles.timeAgo}>{getTimeAgo(item.created_at)}</Text>

                <View style={styles.actionButtons}>
                  <TouchableOpacity
                    style={[styles.actionButton, styles.acceptButton]}
                    onPress={() => acceptFriendRequest(item.id, item.sender_id)}
                  >
                    <Feather name="check" size={16} color="#fff" />
                    <Text style={styles.acceptButtonText}>Accept</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.actionButton, styles.declineButton]}
                    onPress={() => declineFriendRequest(item.id)}
                  >
                    <Feather name="x" size={16} color="#888" />
                    <Text style={styles.declineButtonText}>Decline</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          )}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Feather name="bell" size={64} color="#444" />
              <Text style={styles.emptyText}>No notifications</Text>
              <Text style={styles.emptySubtext}>
                Friend requests will appear here
              </Text>
            </View>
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  placeholder: {
    width: 40,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: 16,
  },
  requestItem: {
    flexDirection: 'row',
    gap: 12,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  requestInfo: {
    flex: 1,
    gap: 6,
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
  requestText: {
    fontSize: 14,
    color: '#ccc',
  },
  timeAgo: {
    fontSize: 12,
    color: '#888',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 30,
    gap: 6,
  },
  acceptButton: {
    backgroundColor: '#667eea',
  },
  acceptButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '600',
  },
  declineButton: {
    backgroundColor: '#2A2A2F',
    borderWidth: 1,
    borderColor: '#444',
  },
  declineButtonText: {
    color: '#888',
    fontSize: 14,
    fontWeight: '600',
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
    gap: 12,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#555',
  },
});
