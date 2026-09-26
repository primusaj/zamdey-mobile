// src/config/api.js
import axios from 'axios';

// ---------------------------------------------------------
// ⚠️ CRITICAL STEP: REPLACE THIS IP ADDRESS
// ---------------------------------------------------------
// If you are on an Android Emulator (Android Studio), use: 'http://10.0.2.2:3000'
// If you are on a Physical Phone or Expo Go, use your Computer's IP: 'http://192.168.X.X:3000'
// ---------------------------------------------------------

const MY_COMPUTER_IP = '172.20.10.4'; // <--- CHANGE THIS TO YOUR IPv4 FROM STEP 1

const API_URL = `http://${MY_COMPUTER_IP}:5000`; 

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000, // 10 seconds timeout
});

export default api;