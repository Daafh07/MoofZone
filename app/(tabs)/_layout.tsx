import { Tabs, router } from 'expo-router';
import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Feather } from '@expo/vector-icons';

import { HapticTab } from '@/components/haptic-tab';

export default function TabLayout() {
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: '#fff',
        tabBarInactiveTintColor: '#999',
        headerShown: false,
        tabBarButton: HapticTab,
        tabBarStyle: {
          backgroundColor: '#1F1F24',
          borderTopColor: '#2a2a2a',
          borderTopWidth: 1,
          height: 85,
          paddingBottom: 25,
          paddingTop: 8,
        },
        tabBarShowLabel: false,
        tabBarIconStyle: {
          marginTop: 0,
        },
      }}>
      {/* Home */}
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color }) => <Feather name="home" size={26} color={color} />,
        }}
      />

      {/* Zones/Explore */}
      <Tabs.Screen
        name="explore"
        options={{
          title: 'Zones',
          tabBarIcon: ({ color }) => <Feather name="globe" size={26} color={color} />,
        }}
      />

      {/* Search - Hidden, accessed via header */}
      <Tabs.Screen
        name="search"
        options={{
          href: null,
        }}
      />

      {/* Create/Add */}
      <Tabs.Screen
        name="add"
        options={{
          title: 'Add',
          tabBarIcon: ({ color }) => (
            <View style={styles.addButton}>
              <Feather name="plus-circle" size={26} color={color} />
            </View>
          ),
        }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            router.push('/create-post' as any);
          },
        }}
      />

      {/* Shop */}
      <Tabs.Screen
        name="shop"
        options={{
          title: 'Shop',
          tabBarIcon: ({ color }) => <Feather name="shopping-bag" size={26} color={color} />,
        }}
      />

      {/* Profile */}
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color }) => <Feather name="user" size={26} color={color} />,
        }}
      />

      {/* Hidden tabs */}
      <Tabs.Screen
        name="mixed"
        options={{
          href: null,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  addButton: {
    justifyContent: 'center',
    alignItems: 'center',
  },
});
