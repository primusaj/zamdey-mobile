import React from 'react';
import { LinearGradient } from 'expo-linear-gradient';

export default function GradientBox({
  colors = ['#00B14F', '#009640'],
  start = { x: 0, y: 0 },
  end = { x: 1, y: 1 },
  style,
  pointerEvents,
  children,
}) {
  return (
    <LinearGradient
      colors={colors}
      start={start}
      end={end}
      style={style}
      pointerEvents={pointerEvents}
    >
      {children}
    </LinearGradient>
  );
}
