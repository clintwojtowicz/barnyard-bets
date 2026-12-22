import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RCColors, RCRadius, RCShadow } from '../theme/raccoonCreek';

interface RaccoonCrestProps {
  compact?: boolean;
}

/**
 * "The Roosters" club crest & header banner for Raccoon Creek Golf Course (Littleton, CO).
 */
export function RaccoonCrest({ compact = false }: RaccoonCrestProps) {
  if (compact) {
    return (
      <View style={styles.compactContainer}>
        <View style={styles.compactBadge}>
          <Text style={styles.compactEmoji}>🐓</Text>
        </View>
        <View>
          <Text style={styles.compactTitle}>BARNYARD BETS</Text>
          <Text style={styles.compactSub}>The Roosters • Raccoon Creek</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.heroBanner}>
      <View style={styles.heroAccentBar} />
      <View style={styles.heroTopRow}>
        <View style={styles.emblemOuter}>
          <View style={styles.emblemCircle}>
            <Text style={styles.heroEmoji}>🐓</Text>
          </View>
        </View>
        <View style={styles.heroTextCol}>
          <View style={styles.kickerRow}>
            <View style={styles.kickerDot} />
            <Text style={styles.kicker}>THE ROOSTERS • RACCOON CREEK GC</Text>
          </View>
          <Text style={styles.title}>Barnyard Bets</Text>
          <Text style={styles.subtitle}>
            Littleton, CO • Home of The Barn
          </Text>
        </View>
      </View>

      <View style={styles.heroFooterStrip}>
        <View style={styles.coursePill}>
          <Ionicons name="flag-outline" size={13} color={RCColors.brass} />
          <Text style={styles.coursePillText}>Par 72 • 18 Holes</Text>
        </View>
        <View style={styles.coursePill}>
          <Ionicons name="people-outline" size={13} color={RCColors.brass} />
          <Text style={styles.coursePillText}>2–5 Players</Text>
        </View>
        <View style={styles.coursePill}>
          <Ionicons name="cash-outline" size={13} color={RCColors.brass} />
          <Text style={styles.coursePillText}>6 House Games</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroBanner: {
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.xl,
    padding: 22,
    overflow: 'hidden',
    ...RCShadow.raised,
  },
  heroAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: RCColors.roosterRed,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  emblemOuter: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: 'rgba(217, 45, 58, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: 'rgba(217, 45, 58, 0.55)',
  },
  emblemCircle: {
    width: 52,
    height: 52,
    borderRadius: 15,
    backgroundColor: RCColors.pineDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroEmoji: {
    fontSize: 28,
  },
  heroTextCol: {
    flex: 1,
  },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  kickerDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: RCColors.roosterRed,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.3,
    color: RCColors.brass,
  },
  title: {
    fontSize: 30,
    fontWeight: '900',
    color: RCColors.white,
    letterSpacing: -0.7,
  },
  subtitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#BBD2C7',
    marginTop: 2,
  },
  heroFooterStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  coursePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RCRadius.pill,
  },
  coursePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#EEF5F1',
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  compactBadge: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: RCColors.pineDark,
    borderWidth: 1.5,
    borderColor: RCColors.roosterRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactEmoji: {
    fontSize: 16,
  },
  compactTitle: {
    fontSize: 13,
    fontWeight: '900',
    color: RCColors.white,
    letterSpacing: 0.8,
  },
  compactSub: {
    fontSize: 10,
    fontWeight: '600',
    color: '#B5CFC3',
  },
});
