import { useFonts } from 'expo-font';
import { StatusBar, Text, View } from 'react-native';
import HomeScreen from './src/screens/HomeScreen';

// Note: Add SF Pro font files to /assets/fonts/
// - assets/fonts/SFProText-Regular.ttf
// - assets/fonts/SFProText-Medium.ttf
// - assets/fonts/SFProText-Bold.ttf

export default function App() {
  const [fontsLoaded] = useFonts({
    SFProText: require('./assets/fonts/SFProText-Regular.ttf'),
    'SFProText-Medium': require('./assets/fonts/SFProText-Medium.ttf'),
    'SFProText-Bold': require('./assets/fonts/SFProText-Bold.ttf'),
  });

  if (!fontsLoaded) {
    return <View style={{flex:1, backgroundColor:'#1F1F24'}} />;
  }

  // Set default font family globally
  if (Text.defaultProps == null) Text.defaultProps = {};
  Text.defaultProps.style = { fontFamily: 'SFProText', color: '#FFFFFF' };

  return (
    <>
      <StatusBar barStyle="light-content" backgroundColor="#1F1F24" />
      <HomeScreen />
    </>
  );
}