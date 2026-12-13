import React, { memo, useEffect, useState } from 'react';
import { Animated, Easing, Platform } from 'react-native';
import { Fan } from 'lucide-react-native';

interface SpinningFanIconProps {
  spinning: boolean;
  size?: number;
  color: string;
  strokeWidth?: number;
}

export const SpinningFanIcon = memo(function SpinningFanIcon({
  spinning,
  size = 24,
  color,
  strokeWidth = 2,
}: SpinningFanIconProps) {
  const [spinAnim] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!spinning) {
      spinAnim.stopAnimation();
      spinAnim.setValue(0);
      return;
    }

    spinAnim.setValue(0);
    const loop = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 1200,
        easing: Easing.linear,
        isInteraction: false,
        useNativeDriver: Platform.OS !== 'web',
      }),
      { iterations: -1, resetBeforeIteration: true }
    );
    loop.start();

    return () => {
      loop.stop();
    };
  }, [spinning, spinAnim]);

  const rotate = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  return (
    <Animated.View style={{ transform: [{ rotate }] }}>
      <Fan size={size} color={color} strokeWidth={strokeWidth} />
    </Animated.View>
  );
});
