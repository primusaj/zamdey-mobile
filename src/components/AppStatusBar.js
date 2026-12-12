import React from 'react';
import { StatusBar } from 'expo-status-bar';

export default function AppStatusBar({ style = 'dark' }) {
  return <StatusBar style={style} />;
}
