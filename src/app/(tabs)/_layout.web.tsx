import { Ionicons } from '@expo/vector-icons';
import { Href, router, Slot, usePathname } from 'expo-router';
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/theme/ThemeContext';
import { Radius, Spacing } from '@/theme/tokens';
import { WEB_THEME_PRESETS, WebThemePreference } from '@/theme/webPresets';

const NAV_ITEMS: {
  href: Href;
  match: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { href: '/(tabs)', match: '/', label: 'Code Studio', icon: 'code-slash-outline' },
  { href: '/(tabs)/chat' as Href, match: '/chat', label: 'AI Chat', icon: 'sparkles-outline' },
  { href: '/(tabs)/history', match: '/history', label: 'History', icon: 'time-outline' },
  { href: '/(tabs)/settings', match: '/settings', label: 'Settings', icon: 'settings-outline' },
];

const THEME_CYCLES: WebThemePreference[] = WEB_THEME_PRESETS.map((p) => p.id);

export default function WebTabsLayout() {
  const { colors, preference, setPreference } = useTheme();
  const { user } = useAuth();
  const pathname = usePathname();
  const { width, height } = useWindowDimensions();

  const isWide = width >= 768 && height >= 520;

  const cycleTheme = () => {
    const idx = THEME_CYCLES.indexOf(preference as WebThemePreference);
    const next = THEME_CYCLES[(idx + 1) % THEME_CYCLES.length];
    setPreference(next as Parameters<typeof setPreference>[0]);
  };

  const activeThemeLabel =
    WEB_THEME_PRESETS.find((p) => p.id === preference)?.label ?? preference;

  const isRouteActive = (match: string) => {
    if (match === '/') {
      return pathname === '/' || pathname === '/index';
    }
    return pathname.startsWith(match);
  };

  const studentName =
    (user?.user_metadata?.full_name as string | undefined) ||
    user?.email?.split('@')[0] ||
    'Guest';

  return (
    <View
      style={[
        styles.shell,
        {
          backgroundColor: colors.background,
          flexDirection: isWide ? 'row' : 'column',
        },
      ]}
    >
      {isWide ? (
        <View
          style={[
            styles.sidebar,
            {
              backgroundColor: colors.surface,
              borderRightColor: colors.border,
            },
          ]}
        >
          {/* Brand */}
          <View style={styles.brandRow}>
            <View
              style={[styles.brandBadge, { backgroundColor: colors.primary }]}
            >
              <Ionicons
                name="code-working"
                size={18}
                color={colors.primaryText}
              />
            </View>
            <View>
              <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>
                CodeFlow AI
              </Text>
              <Text style={[styles.brandSub, { color: colors.textMuted }]}>
                Web Studio
              </Text>
            </View>
          </View>

          {/* Nav Items */}
          <View style={styles.navList}>
            {NAV_ITEMS.map((item) => {
              const active = isRouteActive(item.match);
              return (
                <Pressable
                  key={item.match}
                  onPress={() => router.push(item.href)}
                  style={[
                    styles.navBtn,
                    {
                      backgroundColor: active
                        ? colors.primarySoft
                        : 'transparent',
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={18}
                    color={active ? colors.primary : colors.textSecondary}
                  />
                  <Text
                    style={[
                      styles.navLabel,
                      {
                        color: active ? colors.primary : colors.textPrimary,
                        fontWeight: active ? '700' : '500',
                      },
                    ]}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* Footer: Quick Theme + User */}
          <View
            style={[styles.sidebarFooter, { borderTopColor: colors.border }]}
          >
            <Pressable
              onPress={cycleTheme}
              style={[
                styles.themePill,
                {
                  backgroundColor: colors.surfaceElevated,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name={
                  preference === 'dark'
                    ? 'moon-outline'
                    : preference === 'light'
                      ? 'sunny-outline'
                      : 'contrast-outline'
                }
                size={15}
                color={colors.primary}
              />
              <Text style={[styles.themeText, { color: colors.textPrimary }]}>
                {activeThemeLabel}
              </Text>
            </Pressable>

            <Text
              numberOfLines={1}
              style={[styles.userLabel, { color: colors.textMuted }]}
            >
              {studentName}
            </Text>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.topBar,
            { backgroundColor: colors.surface, borderBottomColor: colors.border },
          ]}
        >
          <Text style={[styles.brandTitle, { color: colors.textPrimary }]}>
            CodeFlow AI
          </Text>
          <View style={styles.topNavRow}>
            {NAV_ITEMS.map((item) => {
              const active = isRouteActive(item.match);
              return (
                <Pressable
                  key={item.match}
                  onPress={() => router.push(item.href)}
                  style={[
                    styles.compactNavBtn,
                    {
                      backgroundColor: active
                        ? colors.primarySoft
                        : 'transparent',
                    },
                  ]}
                >
                  <Ionicons
                    name={item.icon}
                    size={18}
                    color={active ? colors.primary : colors.textSecondary}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <View style={styles.mainContent}>
        <Slot />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shell: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
  sidebar: {
    width: 224,
    borderRightWidth: 1,
    padding: Spacing.md,
    justifyContent: 'space-between',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: 4,
  },
  brandBadge: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 16,
    fontWeight: '800',
  },
  brandSub: {
    fontSize: 11,
    fontWeight: '600',
  },
  navList: {
    flex: 1,
    marginTop: Spacing.lg,
    gap: 6,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.md,
  },
  navLabel: {
    fontSize: 14,
  },
  sidebarFooter: {
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    gap: Spacing.sm,
  },
  themePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  themeText: {
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  userLabel: {
    fontSize: 12,
    paddingHorizontal: 4,
  },
  topBar: {
    width: '100%',
    flexShrink: 0,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
  },
  topNavRow: {
    flexDirection: 'row',
    gap: 6,
  },
  compactNavBtn: {
    padding: 8,
    borderRadius: Radius.md,
  },
  mainContent: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },
});
