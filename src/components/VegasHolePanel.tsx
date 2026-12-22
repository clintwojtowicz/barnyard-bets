import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  computeVegasHole,
  evaluateVegas,
  formatVegasPointValue,
  getVegasSettings,
} from '../engine/games/vegas';
import {
  formatMoney,
  RCColors,
  RCRadius,
  RCShadow,
} from '../theme/raccoonCreek';
import { GameConfig, RoundState } from '../types/golf';

interface VegasHolePanelProps {
  round: RoundState;
  game: GameConfig;
  holeNumber: number;
}

export function VegasHolePanel({
  round,
  game,
  holeNumber,
}: VegasHolePanelProps) {
  const b = computeVegasHole(round, game, holeNumber);
  const standing = evaluateVegas(round, game);
  const settings = getVegasSettings(game);

  const deltaTeamA =
    b.teamAIds[0] !== undefined ? b.moneyDeltaByPlayer[b.teamAIds[0]] ?? 0 : 0;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.iconBox}>
            <Ionicons name="dice" size={16} color={RCColors.brass} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Vegas (2 vs 2) • Hole {holeNumber}</Text>
            <Text style={styles.subtitle}>
              {formatVegasPointValue(game.baseStake)} (
              {settings.payoutMode === 'per_team' ? 'split/team' : 'per player'}
              ) • {game.useHandicaps ? 'Net' : 'Gross'} • Birdie Flip
              {settings.doubleBirdieBonusTen ? ' / 2-Birdie +10' : ''}
            </Text>
          </View>
        </View>
      </View>

      {!b.complete ? (
        <View style={styles.pendingBox}>
          <Text style={styles.pendingText}>
            Enter all 4 scores on Hole {holeNumber} to calculate Vegas numbers.
          </Text>
        </View>
      ) : (
        <View style={styles.resultWrap}>
          <View style={styles.scoreCardsRow}>
            {/* Team A Number */}
            <View
              style={[
                styles.teamNumCard,
                b.pointDiff > 0 && styles.teamNumCardWinner,
              ]}
            >
              <Text style={styles.teamLabel} numberOfLines={1}>
                {b.teamALabel}
              </Text>
              <Text style={styles.bigNum}>{b.teamAFinal}</Text>
              {b.teamAFlipped ? (
                <View style={styles.flipBadge}>
                  <Text style={styles.flipBadgeText}>
                    {b.teamAAddedTen ? 'FLIP +10' : 'FLIPPED'}
                  </Text>
                </View>
              ) : (
                <Text style={styles.rawScores}>
                  ({b.teamAScores.join(' & ')})
                </Text>
              )}
            </View>

            <View style={styles.diffCol}>
              <Text style={styles.diffPts}>
                {b.pointDiff === 0
                  ? 'PUSH'
                  : `${Math.abs(b.pointDiff)} pts`}
              </Text>
              <Text
                style={[
                  styles.diffMoney,
                  deltaTeamA !== 0 && { color: RCColors.pine },
                ]}
              >
                {deltaTeamA === 0
                  ? '$0'
                  : `${formatMoney(Math.abs(deltaTeamA), false)}/ea`}
              </Text>
            </View>

            {/* Team B Number */}
            <View
              style={[
                styles.teamNumCard,
                b.pointDiff < 0 && styles.teamNumCardWinner,
              ]}
            >
              <Text style={styles.teamLabel} numberOfLines={1}>
                {b.teamBLabel}
              </Text>
              <Text style={styles.bigNum}>{b.teamBFinal}</Text>
              {b.teamBFlipped ? (
                <View style={styles.flipBadge}>
                  <Text style={styles.flipBadgeText}>
                    {b.teamBAddedTen ? 'FLIP +10' : 'FLIPPED'}
                  </Text>
                </View>
              ) : (
                <Text style={styles.rawScores}>
                  ({b.teamBScores.join(' & ')})
                </Text>
              )}
            </View>
          </View>

          <Text style={styles.runningHeadline}>{standing.statusHeadline}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: RCColors.border,
    gap: 12,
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
    backgroundColor: '#6B3A5E',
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
  resultWrap: {
    gap: 8,
  },
  scoreCardsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  teamNumCard: {
    flex: 1,
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    padding: 10,
    alignItems: 'center',
    gap: 2,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  teamNumCardWinner: {
    backgroundColor: RCColors.sageTint,
    borderColor: RCColors.fairway,
    borderWidth: 1.5,
  },
  teamLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.inkMuted,
  },
  bigNum: {
    fontSize: 28,
    fontWeight: '800',
    color: RCColors.ink,
  },
  rawScores: {
    fontSize: 11,
    fontWeight: '600',
    color: RCColors.inkSubtle,
  },
  flipBadge: {
    backgroundColor: RCColors.moneyNegativeBg,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RCRadius.pill,
  },
  flipBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: RCColors.moneyNegative,
  },
  diffCol: {
    alignItems: 'center',
    minWidth: 64,
    gap: 2,
  },
  diffPts: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.barnwood,
  },
  diffMoney: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  runningHeadline: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.pineDark,
    textAlign: 'center',
    backgroundColor: RCColors.parchment,
    paddingVertical: 6,
    borderRadius: RCRadius.sm,
  },
});
