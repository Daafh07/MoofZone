import { Dimensions, Platform, PixelRatio } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// Breakpoints (like Tailwind)
export const BREAKPOINTS = {
  xs: 320,   // Small phones
  sm: 375,   // iPhone SE, 8
  md: 390,   // iPhone 12, 13, 14
  lg: 428,   // iPhone 14 Pro Max
  xl: 768,   // iPads, tablets
  xxl: 1024, // iPad Pro, large tablets
};

// Device types
export const isSmallDevice = SCREEN_WIDTH < BREAKPOINTS.sm;
export const isMediumDevice = SCREEN_WIDTH >= BREAKPOINTS.sm && SCREEN_WIDTH < BREAKPOINTS.lg;
export const isLargeDevice = SCREEN_WIDTH >= BREAKPOINTS.lg && SCREEN_WIDTH < BREAKPOINTS.xl;
export const isTablet = SCREEN_WIDTH >= BREAKPOINTS.xl;

// Platform checks
export const isIOS = Platform.OS === 'ios';
export const isAndroid = Platform.OS === 'android';
export const isWeb = Platform.OS === 'web';

// Screen dimensions
export const screenWidth = SCREEN_WIDTH;
export const screenHeight = SCREEN_HEIGHT;

/**
 * Scale size based on screen width
 * Base width is iPhone 12 Pro (390px)
 */
const baseWidth = 390;
export function scale(size: number): number {
  return (SCREEN_WIDTH / baseWidth) * size;
}

/**
 * Scale size based on screen height
 * Base height is iPhone 12 Pro (844px)
 */
const baseHeight = 844;
export function verticalScale(size: number): number {
  return (SCREEN_HEIGHT / baseHeight) * size;
}

/**
 * Moderate scale - less aggressive scaling
 * Factor 0.5 means it scales half as much
 */
export function moderateScale(size: number, factor: number = 0.5): number {
  return size + (scale(size) - size) * factor;
}

/**
 * Responsive font size
 */
export function fontSize(size: number): number {
  const newSize = scale(size);
  if (Platform.OS === 'ios') {
    return Math.round(PixelRatio.roundToNearestPixel(newSize));
  }
  return Math.round(PixelRatio.roundToNearestPixel(newSize)) - 2;
}

/**
 * Get responsive spacing
 */
export function spacing(base: number): number {
  if (isSmallDevice) return base * 0.8;
  if (isTablet) return base * 1.2;
  return base;
}

/**
 * Get number of columns for grid
 */
export function getGridColumns(minItemWidth: number = 150): number {
  const columns = Math.floor(SCREEN_WIDTH / minItemWidth);
  return Math.max(2, Math.min(columns, 4)); // Between 2 and 4 columns
}

/**
 * Get post/image width (always full width or square)
 */
export function getPostImageWidth(): number {
  return SCREEN_WIDTH;
}

/**
 * Get post/image height (square aspect ratio)
 */
export function getPostImageHeight(): number {
  return SCREEN_WIDTH;
}

/**
 * Get story dimensions
 */
export function getStoryDimensions() {
  const width = moderateScale(70);
  const height = moderateScale(70);
  return { width, height };
}

/**
 * Check if device has notch (iPhone X and newer)
 */
export function hasNotch(): boolean {
  if (Platform.OS === 'ios') {
    const model = Platform.constants.interfaceIdiom;
    // iPhone X and newer have screen height >= 812
    return model === 'phone' && SCREEN_HEIGHT >= 812;
  }
  return false;
}

/**
 * Safe area insets (for devices with notch)
 */
export const SAFE_AREA_PADDING = {
  top: hasNotch() ? 44 : 20,
  bottom: hasNotch() ? 34 : 0,
};

/**
 * Responsive styles helper
 */
export function responsiveStyle<T>(styles: {
  xs?: T;
  sm?: T;
  md?: T;
  lg?: T;
  xl?: T;
  default: T;
}): T {
  if (SCREEN_WIDTH < BREAKPOINTS.sm) return styles.xs || styles.default;
  if (SCREEN_WIDTH < BREAKPOINTS.md) return styles.sm || styles.default;
  if (SCREEN_WIDTH < BREAKPOINTS.lg) return styles.md || styles.default;
  if (SCREEN_WIDTH < BREAKPOINTS.xl) return styles.lg || styles.default;
  return styles.xl || styles.default;
}

/**
 * Get max content width (for tablets)
 */
export function getMaxContentWidth(): number {
  return isTablet ? 600 : SCREEN_WIDTH;
}

/**
 * Center content on tablets
 */
export function getCenteredContentStyle() {
  if (!isTablet) return {};

  return {
    width: getMaxContentWidth(),
    alignSelf: 'center' as const,
  };
}
