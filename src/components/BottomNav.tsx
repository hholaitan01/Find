import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { Briefcase, House, MessageCircle, Search } from "lucide-react-native";
import { Pressable, StyleSheet, View } from "react-native";

import { supabase } from "@/lib/supabase";
import type { StringKey } from "@/i18n/strings";
import { useApp } from "@/state/AppState";
import { usePrefs } from "@/state/Preferences";
import { CONTENT_MAX_WIDTH, colors } from "@/theme/tokens";
import { Text } from "./Text";

export type Tab = "home" | "search" | "messages" | "business";

const items: {
  key: Tab;
  label: StringKey;
  href: "/" | "/search" | "/inbox" | "/business";
  Icon: typeof House;
}[] = [
  { key: "home", label: "tab.home", href: "/", Icon: House },
  { key: "search", label: "tab.search", href: "/search", Icon: Search },
  { key: "messages", label: "tab.messages", href: "/inbox", Icon: MessageCircle },
  { key: "business", label: "tab.business", href: "/business", Icon: Briefcase },
];

function useUnreadCount() {
  const { userId } = useApp();
  return useQuery({
    queryKey: ["unread", userId],
    enabled: !!userId,
    refetchInterval: 30_000,
    queryFn: async () => {
      const { count } = await supabase
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .is("read_at", null)
        .like("link", "/chat/%");
      return count ?? 0;
    },
  }).data;
}

/** Find / Bottom navigation — Home, Search, Messages, Business. */
export function BottomNav({
  active,
  bottomInset,
}: {
  active?: Tab;
  bottomInset: number;
}) {
  const { setMode } = useApp();
  const { t } = usePrefs();
  const unread = useUnreadCount();
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(bottomInset, 8) }]}>
      <View style={styles.row} accessibilityRole="tablist">
        {items.map(({ key, label, href, Icon }) => {
          const isActive = key === active;
          const color = isActive ? colors.green : colors.muted;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              accessibilityLabel={t(label)}
              style={styles.item}
              onPress={() => {
                setMode(key === "business" ? "working" : "hiring");
                router.navigate(href);
              }}
            >
              <View>
                <Icon size={22} color={color} strokeWidth={2} />
                {key === "messages" && !!unread ? (
                  <View style={styles.dot} />
                ) : null}
              </View>
              <Text variant="caption" style={{ color }}>
                {t(label)}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: "center",
    backgroundColor: colors.white,
    paddingTop: 4,
    minHeight: 72,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  row: { flexDirection: "row", width: "100%", maxWidth: CONTENT_MAX_WIDTH },
  item: {
    flex: 1,
    height: 64,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  dot: {
    position: "absolute",
    right: -4,
    top: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.yellow,
  },
});
