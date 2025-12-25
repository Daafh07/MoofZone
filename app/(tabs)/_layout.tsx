import { Tabs, router } from 'expo-router';
import React from 'react';
import { TouchableOpacity, View, StyleSheet } from 'react-native';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';

// Custom center button component (like TikTok/Instagram)
function CenterTabButton() {
  return (
    <TouchableOpacity
      style={styles.centerButton}
      onPress={() => router.push('/create-post' as any)}
      activeOpacity={0.7}
    >
      <View style={styles.centerButtonInner}>
        <IconSymbol name="plus" size={28} color="#fff" />
      </View>
    </TouchableOpacity>
  );
}

export default function TabLayout() {
  const colorScheme = useColorScheme();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#fff',
        tabBarInactiveTintColor: '#666',
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: '#1a1a1a',
          borderTopColor: 'transparent',
          borderTopWidth: 0,
          height: 70,
          paddingBottom: 10,
          paddingTop: 10,
        },
        tabBarShowLabel: false,
        tabBarIconStyle: {
          marginTop: 0,
        },
      }}>
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <IconSymbol size={30} name="house.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Zones',
          tabBarIcon: ({ color }) => <IconSymbol size={30} name="globe" color={color} />,
        }}
      />
      {/* Center "Add" button - like TikTok/Instagram */}
      <Tabs.Screen
        name="add"
        options={{
          title: '',
          tabBarIcon: () => <CenterTabButton />,
          tabBarButton: (props) => (
            <TouchableOpacity
              {...props}
              onPress={() => router.push('/create-post' as any)}
              style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="shop"
        options={{
          title: 'Shop',
          tabBarIcon: ({ color }) => <IconSymbol size={30} name="bag.fill" color={color} />,
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <IconSymbol size={30} name="person.circle.fill" color={color} />,
        }}
      />
      {/* Hidden tabs - not in tab bar */}
      <Tabs.Screen
        name="mixed"
        options={{
          href: null, // Hide from tab bar
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  centerButton: {
    top: -10, // Lift it up slightly
    justifyContent: 'center',
    alignItems: 'center',
  },
  centerButtonInner: {
    width: 56,
    height: 56,
    borderRadius: 12,
    backgroundColor: '#667eea',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#667eea',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});

