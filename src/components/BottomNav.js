import { Feather, MaterialCommunityIcons } from '@expo/vector-icons';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import colors from '../theme/colors';

export default function BottomNav() {
  return (
    <View style={styles.container} pointerEvents="box-none">
      <View style={styles.bar}>
        <TouchableOpacity style={styles.icon}><Feather name="home" size={22} color={colors.white} /></TouchableOpacity>
        <TouchableOpacity style={styles.icon}><MaterialCommunityIcons name="web" size={22} color={colors.white} /></TouchableOpacity>
        <View style={styles.spacer} />
        <TouchableOpacity style={styles.icon}><Feather name="shopping-bag" size={22} color={colors.white} /></TouchableOpacity>
        <TouchableOpacity style={styles.icon}><Feather name="user" size={22} color={colors.white} /></TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.centerButton}>
        <Feather name="plus" size={26} color={colors.white} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 18,
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    backgroundColor: '#18181B',
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 20,
    width: '92%',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#0F0F10',
  },
  icon: {
    width: 46,
    height: 46,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  spacer: { width: 46 },
  centerButton: {
    position: 'absolute',
    bottom: 10,
    width: 68,
    height: 68,
    borderRadius: 18,
    backgroundColor: colors.accentBlue,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.accentBlue,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 8,
  },
});
