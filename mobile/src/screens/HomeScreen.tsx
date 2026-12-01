import React from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useGameStore } from '../store/useGameStore';
import { BRUTAL_BORDER, BRUTAL_BUTTON, THEME } from '../theme/neoBrutal';

interface GameCardItem {
  id: string;
  title: string;
  subtitle: string;
  icon: string;
  bg: string;
  available: boolean;
}

const GAME_CARDS: GameCardItem[] = [
  {
    id: 'tien_len',
    title: 'Tiến Lên',
    subtitle: '2–4 người',
    icon: '🃏',
    bg: THEME.pastels[0],
    available: true,
  },
  {
    id: 'phom',
    title: 'Phỏm / Tá Lả',
    subtitle: 'Ù, móm, đền chốt',
    icon: '🂡',
    bg: THEME.pastels[1],
    available: false,
  },
  {
    id: 'mau_binh',
    title: 'Mậu Binh',
    subtitle: 'Tính chi, sập hầm',
    icon: '🎴',
    bg: THEME.pastels[2],
    available: false,
  },
  {
    id: 'custom',
    title: 'Tự Do',
    subtitle: 'Ghi điểm mọi trò chơi',
    icon: '✨',
    bg: THEME.pastels[3],
    available: false,
  },
];

export function HomeScreen() {
  const { selectGame, openSettings } = useGameStore();

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.topRow}>
        <View style={styles.heroPill}>
          <Text style={styles.heroPillText}>
            SỔ GHI ĐIỂM ĐÁNH BÀI • NHANH & GỌN
          </Text>
        </View>
        <TouchableOpacity style={styles.settingsBtn} onPress={openSettings}>
          <Text style={styles.settingsBtnText}>⚙️ Cài đặt</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.title}>Chọn Trò Chơi Để Bắt Đầu.</Text>
      <Text style={styles.subtitle}>
        Lưu điểm từng ván, tự động cộng dồn, hỗ trợ luật phạt riêng cho nhóm bạn.
      </Text>

      <View style={styles.grid}>
        {GAME_CARDS.map((card) => (
          <TouchableOpacity
            key={card.id}
            activeOpacity={card.available ? 0.85 : 1}
            style={[
              styles.card,
              { backgroundColor: card.bg },
              !card.available && styles.cardDisabled,
            ]}
            onPress={() => {
              if (card.available && card.id === 'tien_len') {
                selectGame('tien_len');
              }
            }}
          >
            <Text style={styles.cardIcon}>{card.icon}</Text>
            <Text style={styles.cardTitle}>{card.title}</Text>
            <Text style={styles.cardSubtitle}>{card.subtitle}</Text>

            <View
              style={[
                styles.cardBadge,
                card.available ? styles.badgeActive : styles.badgeSoon,
              ]}
            >
              <Text
                style={[
                  styles.cardBadgeText,
                  card.available && styles.cardBadgeTextActive,
                ]}
              >
                {card.available ? 'Mở bàn →' : 'Sắp ra mắt'}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingTop: 56,
    paddingBottom: 40,
    backgroundColor: THEME.bg,
    flexGrow: 1,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    gap: 8,
  },
  heroPill: {
    flexShrink: 1,
    backgroundColor: THEME.badgeBg,
    borderWidth: 1.5,
    borderColor: THEME.ink,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  settingsBtn: {
    backgroundColor: THEME.cream,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    ...BRUTAL_BUTTON,
  },
  settingsBtnText: {
    color: THEME.ink,
    fontSize: 12,
    fontWeight: '800',
  },
  heroPillText: {
    color: THEME.ink,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    color: THEME.ink,
    lineHeight: 36,
  },
  subtitle: {
    fontSize: 14,
    color: THEME.muted,
    marginTop: 8,
    marginBottom: 24,
    lineHeight: 20,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '48%',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    ...BRUTAL_BORDER,
  },
  cardDisabled: {
    opacity: 0.65,
  },
  cardIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '900',
    color: THEME.ink,
    textAlign: 'center',
  },
  cardSubtitle: {
    fontSize: 12,
    color: THEME.muted,
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
    minHeight: 32,
  },
  cardBadge: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
    width: '100%',
    alignItems: 'center',
  },
  badgeActive: {
    backgroundColor: THEME.sage,
    ...BRUTAL_BUTTON,
  },
  badgeSoon: {
    backgroundColor: THEME.surface,
    borderWidth: 1.5,
    borderColor: THEME.ink,
  },
  cardBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: THEME.muted,
  },
  cardBadgeTextActive: {
    color: THEME.surface,
  },
});
