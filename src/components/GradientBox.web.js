import React from 'react';
import { View } from 'react-native';

export default function GradientBox({ colors = ['#00B14F', '#009640'], style, children }) {
  return (
    <View
      style={[
        {
          backgroundColor: colors[0],
          backgroundImage: `linear-gradient(135deg, ${colors[0]}, ${colors[1] || colors[0]})`,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
