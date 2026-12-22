import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  computeNinePointHole,
  evaluateNinePoint,
  formatPointValue,
} from '../engine/games/ninePoint';
import {
  formatMoney,
  RCColors,
  RCRadius,
  RCShadow,
} from '../theme/raccoonCreek';
import { GameConfig, RoundState } from '../types/golf';

interface NinePointHolePanelProps {
  round: RoundState;
  game: GameConfig;
  holeNumber: number;
}

export function NinePointHolePanel({
  round,
  game,
  holeNumber,
}: NinePointHolePanelProps) {
  const holeBreakdown = computeNinePointHole(round, game, holeNumber);
  const standing = evaluateNinePoint(round, game);
  const participants = round.players
    .filter((p) => game.participantIds.includes(p.id))
    .slice(0, 3);

  const totalPtsMap = new Map<string, string>();
  for (const row of standing.rows) {
    totalPtsMap.set(row.playerId, row.pointsOrStatus);
  }

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.iconBox}>
            <Ionicons name="grid" size={16} color={RCColors.brass} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>9-Point • Hole {holeNumber}</Text>
            <Text style={styles.subtitle}>
              {formatPointValue(game.baseStake)} • 2+ Stroke Sweep = 9 pts •
              Birdie 2× / Eagle 3×
            </Text>
          </View>
        </View>

        {holeBreakdown.bonusLabel && (
          <View style={styles.bonusPill}>
            <Text style={styles.bonusPillText}>{holeBreakdown.bonusLabel}</Text>
          </View>
        )}
      </View>

      {!holeBreakdown.complete ? (
        <View style={styles.pendingBox}>
          <Text style={styles.pendingText}>
            Enter scores for all 3 players on Hole {holeNumber} to award points.
          </Text>
        </View>
      ) : (
        <View style={styles.resultsBox}>
          {holeBreakdown.isSweepByTwo && (
            <View style={styles.sweepBanner}>
              <Ionicons name="flash" size={14} color={RCColors.barnwood} />
              <Text style={styles.sweepText}>
                2+ Stroke Sweep! Winner takes all{' '}
                {9 * holeBreakdown.bonusMult} pts on Hole {holeNumber}
              </Text>
            </View>
          )}

          {participants.map((p) => {
            const pts = holeBreakdown.pointsByPlayer[p.id] ?? 0;
            const delta = holeBreakdown.moneyDeltaByPlayer[p.id] ?? 0;
            return (
              <View key={p.id} style={styles.playerRow}>
                <View style={styles.playerLeft}>
                  <View style={[styles.dot, { backgroundColor: p.color }]} />
                  <Text style={styles.playerName}>{p.name}</Text>
                </View>

                <View style={styles.ptsBadge}>
                  <Text style={styles.ptsBadgeText}>+{pts} pts</Text>
                </View>

                <Text style={styles.totalPtsText}>
                  ({totalPtsMap.get(p.id) ?? '0 pts'})
                </Text>

                <Text
                  style={[
                    styles.deltaText,
                    delta > 0 && { color: RCColors.moneyPositive },
                    delta < 0 && { color: RCColors.moneyNegative },
                  ]}
                >
                  {formatMoney(delta)}
                </Text>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: RCColors.creek,
    gap: 10,
    ...RCShadow.card,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  iconBox: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: RCColors.creek,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
    color: RCColors.ink,
  },
  subtitle: {
    fontSize: 11,
    color: RCColors.inkMuted,
    marginTop: 1,
  },
  bonusPill: {
    backgroundColor: RCColors.brassLight,
    borderWidth: 1,
    borderColor: RCColors.brass,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RCRadius.pill,
  },
  bonusPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.barnwood,
  },
  pendingBox: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
    padding: 10,
  },
  pendingText: {
    fontSize: 12,
    color: RCColors.inkMuted,
    textAlign: 'center',
  },
  resultsBox: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    padding: 10,
    gap: 7,
  },
  sweepBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RCColors.brassLight,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: RCRadius.sm,
  },
  sweepText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.barnwood,
    flex: 1,
  },
  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: RCColors.stone,
  },
  playerLeft: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  playerName: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.ink,
  },
  ptsBadge: {
    backgroundColor: RCColors.sageTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RCRadius.pill,
  },
  ptsBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.pine,
  },
  totalPtsText: {
    fontSize: 11,
    fontWeight: '600',
    color: RCColors.inkMuted,
    minWidth: 50,
    textAlign: 'right',
  },
  deltaText: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.inkMuted,
    minWidth: 58,
    textAlign: 'right',
  },
});
