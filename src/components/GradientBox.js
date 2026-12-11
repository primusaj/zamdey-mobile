import React from 'react';
import { View, Platform } from 'react-native';

export default function GradientBox({ colors = ['#00B14F', '#009640'], style, children }) {
  const webBg =
    Platform.OS === 'web'
      ? { backgroundImage: `linear-gradient(135deg, ${colors[0]}, ${colors[1] || colors[0]})` }
      : { backgroundColor: colors[0] };

  return <View style={[{ backgroundColor: colors[0] }, webBg, style]}>{children}</View>;
}
