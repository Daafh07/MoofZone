import { View, Text, StyleSheet } from 'react-native';
import { Image } from 'expo-image';

interface UserAvatarProps {
  avatarUrl?: string | null;
  username?: string;
  userId?: string;
  size?: number;
}

// Generate a consistent color based on user ID
function getColorForUser(userId?: string): string {
  if (!userId) return '#667eea';

  const colors = [
    '#667eea', // Purple
    '#f093fb', // Pink
    '#4facfe', // Blue
    '#43e97b', // Green
    '#fa709a', // Rose
    '#feca57', // Yellow
    '#ff6348', // Orange
    '#ee5a6f', // Red
  ];

  // Use user ID to generate a consistent index
  let hash = 0;
  for (let i = 0; i < userId.length; i++) {
    hash = userId.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % colors.length;

  return colors[index];
}

export function UserAvatar({ avatarUrl, username, userId, size = 40 }: UserAvatarProps) {
  const borderRadius = size / 2;
  const fontSize = size * 0.45;
  const backgroundColor = getColorForUser(userId);

  if (avatarUrl) {
    return (
      <Image
        source={{ uri: avatarUrl }}
        style={[styles.avatar, { width: size, height: size, borderRadius }]}
        contentFit="cover"
      />
    );
  }

  return (
    <View style={[styles.avatarPlaceholder, { width: size, height: size, borderRadius, backgroundColor }]}>
      <Text style={[styles.avatarLetter, { fontSize }]}>
        {username?.charAt(0).toUpperCase() || 'U'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    // Dynamic size applied via props
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetter: {
    color: '#fff',
    fontWeight: '700',
  },
});
