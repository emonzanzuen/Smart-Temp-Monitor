import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Tabs } from 'expo-router';
import { Activity, Calendar, Home, SlidersHorizontal } from 'lucide-react-native';
import { theme } from '../../constants/theme';

type TabBarProps = Parameters<NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_META: Record<
  string,
  { label: string; Icon: React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }> }
> = {
  index: { label: 'Dashboard', Icon: Home },
  monitor: { label: 'Grafik', Icon: Activity },
  control: { label: 'Kontrol', Icon: SlidersHorizontal },
  history: { label: 'Riwayat', Icon: Calendar },
};

function FloatingPillTabBar({ state, emitter, navigateToTab, insets }: TabBarProps) {
  return (
    <View style={[styles.wrapper, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View style={styles.pillBar} accessibilityRole="tablist">
        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const meta = TAB_META[route.name] ?? { label: route.name, Icon: Home };
          const IconComponent = meta.Icon;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={isFocused ? { selected: true } : {}}
              accessibilityLabel={meta.label}
              style={[styles.tabBtn, isFocused && styles.tabBtnActive]}
            >
              <IconComponent
                size={19}
                color={isFocused ? theme.colors.primary : theme.colors.textMuted}
                strokeWidth={isFocused ? 2.1 : 1.8}
              />
              <Text
                style={[styles.tabLabel, isFocused && styles.tabLabelActive]}
                numberOfLines={1}
              >
                {meta.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <FloatingPillTabBar {...props} />}
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: theme.colors.background },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Dashboard' }} />
      <Tabs.Screen name="monitor" options={{ title: 'Grafik' }} />
      <Tabs.Screen name="control" options={{ title: 'Kontrol' }} />
      <Tabs.Screen name="history" options={{ title: 'Riwayat' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: theme.colors.background,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  pillBar: {
    backgroundColor: theme.colors.navbarBg,
    borderColor: theme.colors.navbarBorder,
    borderWidth: 1,
    borderRadius: theme.radius.pill,
    padding: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    height: 48,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabBtnActive: {
    backgroundColor: theme.colors.surfaceActive,
  },
  tabLabel: {
    color: theme.colors.textMuted,
    fontSize: 10.5,
    fontWeight: '500',
  },
  tabLabelActive: {
    color: theme.colors.primary,
    fontWeight: '600',
  },
});
