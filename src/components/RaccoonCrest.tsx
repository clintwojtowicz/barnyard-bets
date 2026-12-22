import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RCColors, RCRadius } from '../theme/raccoonCreek';

interface RaccoonCrestProps {
  compact?: boolean;
}

/**
 * Custom crest emblem inspired by Raccoon Creek Golf Course & The Historic Barn
 * in Littleton, Colorado.
 */
export function RaccoonCrest({ compact = false }: RaccoonCrestProps) {
  if (compact) {
    return (
      <View style={styles.compactContainer}>
        <View style={styles.compactBadge}>
          <Ionicons name="golf" size={16} color={RCColors.brass} />
        </View>
        <View>
          <Text style={styles.compactTitle}>RACCOON CREEK</Text>
          <Text style={styles.compactSub}>Littleton, CO</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.heroBanner}>
      <View style={styles.heroTopRow}>
        <View style={styles.emblemCircle}>
          <Ionicons name="golf" size={28} color={RCColors.brass} />
        </View>
        <View style={styles.heroTextCol}>
          <Text style={styles.kicker}>LITTLETON, COLORADO • EST. GRANT RANCH</Text>
          <Text style={styles.title}>Raccoon Creek</Text>
          <Text style={styles.subtitle}>Golf Course Games & Live Ledger</Text>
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
          <Text style={styles.coursePillText}>Live Payouts</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  heroBanner: {
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: RCColors.pineDark,
  },
  heroTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  emblemCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: RCColors.pineDark,
    borderWidth: 2,
    borderColor: RCColors.brass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextCol: {
    flex: 1,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: RCColors.brass,
    marginBottom: 2,
  },
  title: {
    fontSize: 26,
    fontWeight: '800',
    color: RCColors.cream,
    letterSpacing: -0.3,
  },
  subtitle: {
    fontSize: 13,
    color: '#CFE0D7',
    marginTop: 2,
  },
  heroFooterStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 16,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  coursePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(22, 54, 40, 0.75)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
  },
  coursePillText: {
    fontSize: 12,
    fontWeight: '600',
    color: RCColors.cream,
  },
  compactContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  compactBadge: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: RCColors.pineDark,
    borderWidth: 1.5,
    borderColor: RCColors.brass,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.cream,
    letterSpacing: 0.7,
  },
  compactSub: {
    fontSize: 10,
    color: '#C9DDD2',
  },
});
