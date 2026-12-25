import React from 'react';
import { View } from 'react-native';

function computeAngleDeg(start = { x: 0, y: 0 }, end = { x: 1, y: 1 }) {
  const dx = (end?.x ?? 1) - (start?.x ?? 0);
  const dy = (end?.y ?? 1) - (start?.y ?? 0);
  const rad = Math.atan2(dy, dx);
  return Math.round((rad * 180) / Math.PI + 90);
}

export default function GradientBox({
  colors = ['#00B14F', '#009640'],
  start = { x: 0, y: 0 },
  end = { x: 1, y: 1 },
  style,
  pointerEvents,
  children,
}) {
  const angle = computeAngleDeg(start, end);
  const safeColors = Array.isArray(colors) && colors.length > 0 ? colors : ['#00B14F', '#009640'];
  const stops = safeColors.join(', ');

  return (
    <View
      pointerEvents={pointerEvents}
      style={[
        {
          backgroundImage: `linear-gradient(${angle}deg, ${stops})`,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}
