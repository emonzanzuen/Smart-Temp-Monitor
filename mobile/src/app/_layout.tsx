import React, { useEffect } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { theme } from '../constants/theme';
import { connectMqtt, disconnectMqtt } from '../services/mqttClient';
import { setupPushNotifications } from '../services/pushNotifications';
import { usePreferencesStore } from '../store/usePreferencesStore';

export default function RootLayout() {
  useEffect(() => {
    void usePreferencesStore.getState().hydratePreferences();
    void setupPushNotifications();
    connectMqtt();
    return () => {
      disconnectMqtt();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <View style={styles.outerShell}>
        <View style={styles.appFrame}>
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: theme.colors.background },
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen
              name="notifications"
              options={{ presentation: 'card', animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="notification-settings"
              options={{ presentation: 'card', animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="settings"
              options={{ presentation: 'card', animation: 'slide_from_right' }}
            />
            <Stack.Screen
              name="wifi-setup"
              options={{ presentation: 'card', animation: 'slide_from_right' }}
            />
          </Stack>
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  outerShell: {
    flex: 1,
    backgroundColor:
      Platform.OS === 'web'
        ? theme.colors.outerBackground
        : theme.colors.background,
    alignItems: 'center',
  },
  appFrame: {
    flex: 1,
    width: '100%',
    maxWidth: Platform.OS === 'web' ? theme.layout.maxMobileWidth : undefined,
    backgroundColor: theme.colors.background,
  },
});
