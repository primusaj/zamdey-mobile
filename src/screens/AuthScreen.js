import React, { useState, useContext } from 'react';
import { 
    View, StyleSheet, Text, TextInput, TouchableOpacity, 
    KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert 
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation } from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Animated, { FadeInDown, FadeInUp, Layout } from 'react-native-reanimated';

import { AuthContext } from '../context/AuthContext';
import ScaleButton from '../components/ScaleButton';
import { linkOrderToUser } from '../api/client';

const COLORS = { primary: '#00B14F', dark: '#0A2533', background: '#F9FAFB', white: '#FFFFFF', gray: '#9CA3AF', inputBg: '#F3F4F6' };

export default function AuthScreen() {
    const navigation = useNavigation();
    const { login, register } = useContext(AuthContext);

    const [isLogin, setIsLogin] = useState(true);
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');

    const handleAuth = async () => {
        if (isLogin) {
            if (!email || !password) return Alert.alert("Almost there!", "Please enter your email and password.");
        } else {
            if (!name || !phone || !email || !password) return Alert.alert("Almost there!", "Please fill in all the details so we can get to know you.");
        }

        setLoading(true);

        try {
            if (isLogin) {
                await login(email.trim(), password);
            } else {
                await register(name.trim(), email.trim(), phone.trim(), password);
            }

            // Retroactive Order Linking
            const activeOrder = await AsyncStorage.getItem('activeOrderId');
            const userData = await AsyncStorage.getItem('user');
            
            if (activeOrder && userData) {
                const parsedUser = JSON.parse(userData);
                await linkOrderToUser(activeOrder, parsedUser.id);
            }

            // 🚨 THE FIX: Wait 300ms to let React AuthContext update globally before switching screens
            setTimeout(async () => {
                const redirectData = await AsyncStorage.getItem('post_login_redirect');
                if (redirectData) {
                    const parsed = JSON.parse(redirectData);
                    await AsyncStorage.removeItem('post_login_redirect');
                    
                    // Route directly to the requested nested tab (e.g., Profile)
                    navigation.navigate(parsed.screen, parsed.params);
                } else {
                    // Default fallback if no breadcrumb exists
                    navigation.navigate('MainTabs', { screen: 'HomeTab' });
                }
                setLoading(false);
            }, 300);

        } catch (error) {
            setLoading(false);
            const title = isLogin ? "Sign In Issue" : "Sign Up Issue";
            const msg = isLogin 
                ? "We couldn't log you in. Please double-check your email and password and try again." 
                : "We couldn't create your account right now. Please check your connection and try again.";
            Alert.alert(title, msg);
        }
    };

    return (
        <SafeAreaView style={styles.container}>
            <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
                <MaterialCommunityIcons name="arrow-left" size={24} color={COLORS.dark} />
            </TouchableOpacity>

            <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
                    
                    <Animated.View entering={FadeInDown.duration(600)} style={styles.headerContainer}>
                        <View style={styles.logoBox}>
                            <MaterialCommunityIcons name="silverware-fork-knife" size={40} color={COLORS.white} />
                        </View>
                        <Text style={styles.title}>{isLogin ? 'Welcome Back!' : 'Create Account'}</Text>
                        <Text style={styles.subtitle}>
                            {isLogin ? 'Sign in to track your orders and saved locations.' : 'Join us to get your favorite meals delivered fast.'}
                        </Text>
                    </Animated.View>

                    <Animated.View layout={Layout.springify()} style={styles.formContainer}>
                        
                        {!isLogin && (
                            <Animated.View entering={FadeInUp.duration(400)}>
                                <View style={styles.inputContainer}>
                                    <MaterialCommunityIcons name="account-outline" size={20} color={COLORS.gray} style={styles.inputIcon} />
                                    <TextInput style={styles.input} placeholder="Full Name" placeholderTextColor={COLORS.gray} value={name} onChangeText={setName} autoCapitalize="words" />
                                </View>
                                <View style={styles.inputContainer}>
                                    <MaterialCommunityIcons name="phone-outline" size={20} color={COLORS.gray} style={styles.inputIcon} />
                                    <TextInput style={styles.input} placeholder="Phone Number (e.g. 670 00 00 00)" placeholderTextColor={COLORS.gray} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
                                </View>
                            </Animated.View>
                        )}

                        <View style={styles.inputContainer}>
                            <MaterialCommunityIcons name="email-outline" size={20} color={COLORS.gray} style={styles.inputIcon} />
                            <TextInput style={styles.input} placeholder="Email Address" placeholderTextColor={COLORS.gray} value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
                        </View>

                        <View style={styles.inputContainer}>
                            <MaterialCommunityIcons name="lock-outline" size={20} color={COLORS.gray} style={styles.inputIcon} />
                            <TextInput style={styles.input} placeholder="Password" placeholderTextColor={COLORS.gray} value={password} onChangeText={setPassword} secureTextEntry={!showPassword} />
                            <TouchableOpacity onPress={() => setShowPassword(!showPassword)} style={styles.eyeIcon}>
                                <MaterialCommunityIcons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color={COLORS.gray} />
                            </TouchableOpacity>
                        </View>

                        <ScaleButton style={styles.submitBtn} onPress={handleAuth} disabled={loading}>
                            {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.submitBtnText}>{isLogin ? 'Sign In' : 'Sign Up'}</Text>}
                        </ScaleButton>

                    </Animated.View>

                    <View style={styles.footer}>
                        <Text style={styles.footerText}>{isLogin ? "Don't have an account? " : "Already have an account? "}</Text>
                        <TouchableOpacity onPress={() => { setIsLogin(!isLogin); setName(''); setPhone(''); setPassword(''); }}>
                            <Text style={styles.footerLink}>{isLogin ? 'Sign Up' : 'Sign In'}</Text>
                        </TouchableOpacity>
                    </View>

                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.white },
    backBtn: { position: 'absolute', top: 50, left: 20, zIndex: 10, width: 40, height: 40, borderRadius: 20, backgroundColor: COLORS.inputBg, justifyContent: 'center', alignItems: 'center' },
    scrollContent: { flexGrow: 1, paddingHorizontal: 25, paddingTop: 80, paddingBottom: 40, justifyContent: 'center' },
    headerContainer: { alignItems: 'center', marginBottom: 40 },
    logoBox: { width: 80, height: 80, borderRadius: 25, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', elevation: 5, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, marginBottom: 20, transform: [{ rotate: '-10deg' }] },
    title: { fontSize: 28, fontWeight: '900', color: COLORS.dark, marginBottom: 10, textAlign: 'center' },
    subtitle: { fontSize: 14, color: COLORS.gray, textAlign: 'center', paddingHorizontal: 20, lineHeight: 20 },
    formContainer: { width: '100%' },
    inputContainer: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.inputBg, borderRadius: 16, height: 60, marginBottom: 15, paddingHorizontal: 15, borderWidth: 1, borderColor: '#E5E7EB' },
    inputIcon: { marginRight: 10 },
    input: { flex: 1, height: '100%', fontSize: 16, color: COLORS.dark, fontWeight: '500' },
    eyeIcon: { padding: 10 },
    submitBtn: { backgroundColor: COLORS.primary, height: 60, borderRadius: 16, justifyContent: 'center', alignItems: 'center', elevation: 3, marginTop: 10, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 6 },
    submitBtnText: { color: COLORS.white, fontSize: 18, fontWeight: 'bold' },
    footer: { flexDirection: 'row', justifyContent: 'center', marginTop: 40 },
    footerText: { fontSize: 15, color: COLORS.gray },
    footerLink: { fontSize: 15, color: COLORS.primary, fontWeight: 'bold' }
});