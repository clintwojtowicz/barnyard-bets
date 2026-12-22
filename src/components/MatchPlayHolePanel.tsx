import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { getRoundHoleOrder } from '../data/raccoonCreekCourse';
import {
  evaluateMatchPlayMatchups,
  getManualPressesForHole,
  getMatchPlaySettings,
  ManualPress,
  PressScope,
} from '../engine/games/matchPlay';
import { RCColors, RCRadius, RCShadow } from '../theme/raccoonCreek';
import { GameConfig, RoundState } from '../types/golf';

interface MatchPlayHolePanelProps {
  round: RoundState;
  game: GameConfig;
  holeNumber: number;
  onUpdateEvent: (eventData: Record<string, unknown>) => void;
}

export function MatchPlayHolePanel({
  round,
  game,
  holeNumber,
  onUpdateEvent,
}: MatchPlayHolePanelProps) {
  const settings = getMatchPlaySettings(game);
  const matchups = evaluateMatchPlayMatchups(round, game);
  const pressesOnThisHole = getManualPressesForHole(round, game.id, holeNumber);

  const [showPressForm, setShowPressForm] = useState(false);
  const [selectedMatchKey, setSelectedMatchKey] = useState<string>(
    matchups[0]?.match.key ?? ''
  );
  const defaultScope: PressScope =
    settings.format === 'overall_only'
      ? 'overall'
      : holeNumber <= 9
      ? 'front'
      : 'back';
  const [selectedScope, setSelectedScope] = useState<PressScope>(defaultScope);
  const [pressStakeText, setPressStakeText] = useState<string>(
    String(
      defaultScope === 'front'
        ? settings.frontStake
        : defaultScope === 'back'
        ? settings.backStake
        : settings.overallStake
    )
  );

  // Sync defaults when changing holes
  useEffect(() => {
    setShowPressForm(false);
    const nextScope: PressScope =
      settings.format === 'overall_only'
        ? 'overall'
        : holeNumber <= 9
        ? 'front'
        : 'back';
    setSelectedScope(nextScope);
    const nextStake =
      nextScope === 'front'
        ? settings.frontStake
        : nextScope === 'back'
        ? settings.backStake
        : settings.overallStake;
    setPressStakeText(String(nextStake));
    if (matchups.length > 0 && !matchups.some((m) => m.match.key === selectedMatchKey)) {
      setSelectedMatchKey(matchups[0].match.key);
    }
  }, [holeNumber, game.id]);

  const handleSelectScope = (scope: PressScope) => {
    setSelectedScope(scope);
    const stake =
      scope === 'front'
        ? settings.frontStake
        : scope === 'back'
        ? settings.backStake
        : settings.overallStake;
    setPressStakeText(String(stake));
  };

  const handleAddManualPress = () => {
    const matchKey = selectedMatchKey || matchups[0]?.match.key;
    if (!matchKey) return;
    const parsedStake = parseFloat(pressStakeText.replace(/[^0-9.]/g, ''));
    const stake =
      !Number.isNaN(parsedStake) && parsedStake > 0
        ? parsedStake
        : settings.overallStake;

    const newPress: ManualPress = {
      id: `mp_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
      matchKey,
      scope: selectedScope,
      startHole: holeNumber,
      stake,
    };

    onUpdateEvent({
      ...(round.holeEvents?.[holeNumber]?.[game.id] ?? {}),
      manualPresses: [...pressesOnThisHole, newPress],
    });
    setShowPressForm(false);
  };

  const handleRemovePress = (pressId: string) => {
    const next = pressesOnThisHole.filter((p) => p.id !== pressId);
    onUpdateEvent({
      ...(round.holeEvents?.[holeNumber]?.[game.id] ?? {}),
      manualPresses: next,
    });
  };

  const currentNineScope: PressScope = holeNumber <= 9 ? 'front' : 'back';
  const currentNineLabel = holeNumber <= 9 ? 'Front 9' : 'Back 9';
  const roundOrder = getRoundHoleOrder(round.startingHole);
  const finalHoleOfRound = roundOrder[roundOrder.length - 1];
  const title =
    game.type === 'match_play_2v2'
      ? 'Match Play (2 vs 2)'
      : 'Match Play (Individual)';

  if (matchups.length === 0) {
    return null;
  }

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.iconBox}>
            <Ionicons
              name={game.type === 'match_play_2v2' ? 'people' : 'trophy'}
              size={16}
              color={RCColors.brass}
            />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>{title}</Text>
            <Text style={styles.subtitle}>
              {settings.format === 'nassau'
                ? `Nassau ($${settings.frontStake}/$${settings.backStake}/$${settings.overallStake})`
                : `Overall 18 ($${settings.overallStake})`}
              {settings.autoPressEnabled
                ? ` • Auto 2-Dn (${settings.autoPressTarget})`
                : ''}
            </Text>
          </View>
        </View>

        <Pressable
          style={[
            styles.pressHeaderBtn,
            showPressForm && styles.pressHeaderBtnActive,
          ]}
          onPress={() => setShowPressForm((v) => !v)}
        >
          <Ionicons
            name={showPressForm ? 'close' : 'add'}
            size={14}
            color={showPressForm ? RCColors.cream : RCColors.pine}
          />
          <Text
            style={[
              styles.pressHeaderBtnText,
              showPressForm && styles.pressHeaderBtnTextActive,
            ]}
          >
            {showPressForm ? 'Cancel' : 'Press'}
          </Text>
        </Pressable>
      </View>

      {/* Manual Press Builder (Starts on Current Hole) */}
      {showPressForm && (
        <View style={styles.pressForm}>
          <Text style={styles.pressFormTitle}>
            Start Manual Press on Hole {holeNumber}
          </Text>

          {matchups.length > 1 && (
            <View style={styles.formSection}>
              <Text style={styles.formLabel}>Match</Text>
              <View style={styles.chipRow}>
                {matchups.map((ev) => {
                  const active = ev.match.key === selectedMatchKey;
                  return (
                    <Pressable
                      key={ev.match.key}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => setSelectedMatchKey(ev.match.key)}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          active && styles.chipTextActive,
                        ]}
                      >
                        {ev.match.sideA.shortLabel} vs {ev.match.sideB.shortLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          <View style={styles.formSection}>
            <Text style={styles.formLabel}>Apply Press To</Text>
            <View style={styles.chipRow}>
              {settings.format === 'nassau' && (
                <Pressable
                  style={[
                    styles.chip,
                    selectedScope === currentNineScope && styles.chipActive,
                  ]}
                  onPress={() => handleSelectScope(currentNineScope)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      selectedScope === currentNineScope &&
                        styles.chipTextActive,
                    ]}
                  >
                    {currentNineLabel} (H{holeNumber}–
                    {holeNumber <= 9 ? 9 : 18})
                  </Text>
                </Pressable>
              )}
              <Pressable
                style={[
                  styles.chip,
                  selectedScope === 'overall' && styles.chipActive,
                ]}
                onPress={() => handleSelectScope('overall')}
              >
                <Text
                  style={[
                    styles.chipText,
                    selectedScope === 'overall' && styles.chipTextActive,
                  ]}
                >
                  Overall 18 (H{holeNumber}–{finalHoleOfRound})
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.stakeConfirmRow}>
            <View style={styles.stakeInputRow}>
              <Text style={styles.formLabel}>Bet ($):</Text>
              <View style={styles.stakeBox}>
                <Text style={styles.dollar}>$</Text>
                <TextInput
                  style={styles.stakeInput}
                  value={pressStakeText}
                  keyboardType="decimal-pad"
                  onChangeText={setPressStakeText}
                />
              </View>
            </View>

            <Pressable
              style={styles.confirmPressBtn}
              onPress={handleAddManualPress}
            >
              <Text style={styles.confirmPressText}>Add Press</Text>
            </Pressable>
          </View>
        </View>
      )}

      {/* Active Manual Presses Started on This Hole */}
      {pressesOnThisHole.length > 0 && (
        <View style={styles.holePressChips}>
          {pressesOnThisHole.map((mp) => {
            const m = matchups.find((x) => x.match.key === mp.matchKey);
            const scopeName =
              mp.scope === 'front'
                ? 'Front 9'
                : mp.scope === 'back'
                ? 'Back 9'
                : 'Overall';
            return (
              <View key={mp.id} style={styles.activePressTag}>
                <Ionicons name="flame" size={13} color={RCColors.barnwood} />
                <Text style={styles.activePressTagText}>
                  {m
                    ? `${m.match.sideA.shortLabel} vs ${m.match.sideB.shortLabel}: `
                    : ''}
                  {scopeName} Press (${mp.stake})
                </Text>
                <Pressable onPress={() => handleRemovePress(mp.id)}>
                  <Ionicons
                    name="close-circle"
                    size={16}
                    color={RCColors.barnwood}
                  />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}

      {/* Matchup Live Cards */}
      <View style={styles.matchupsWrap}>
        {matchups.map((ev) => {
          const holeOut = ev.holeOutcomes[holeNumber];
          const relevantSubs = ev.subMatches.filter((sm) =>
            sm.holeSequence.includes(holeNumber)
          );

          let holeResultBadge = 'Pending';
          if (holeOut && holeOut.winner !== 'pending') {
            if (holeOut.winner === 'tie') {
              holeResultBadge = 'Halved';
            } else {
              const winName =
                holeOut.winner === 'A'
                  ? ev.match.sideA.shortLabel
                  : ev.match.sideB.shortLabel;
              holeResultBadge = `${winName} won${
                holeOut.usedSecondBall ? ' (2nd ball)' : ''
              }`;
            }
          }

          return (
            <View key={ev.match.key} style={styles.matchBox}>
              <View style={styles.matchTopRow}>
                <Text style={styles.matchHeading}>
                  {ev.match.sideA.shortLabel} vs {ev.match.sideB.shortLabel}
                </Text>
                <View style={styles.holeWinnerPill}>
                  <Text style={styles.holeWinnerText}>
                    H{holeNumber}: {holeResultBadge}
                  </Text>
                </View>
              </View>

              <View style={styles.subMatchesList}>
                {relevantSubs.map((sm) => (
                  <View key={sm.id} style={styles.subMatchRow}>
                    <Text style={styles.subMatchLabel}>
                      {sm.label} (${sm.stake})
                    </Text>
                    <Text
                      style={[
                        styles.subMatchStatus,
                        sm.kind !== 'base' && styles.subMatchStatusPress,
                      ]}
                    >
                      {sm.statusText}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 14,
    borderWidth: 1.5,
    borderColor: RCColors.fairway,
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
    backgroundColor: RCColors.pine,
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
  pressHeaderBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: RCColors.sageTint,
    borderWidth: 1,
    borderColor: RCColors.fairway,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RCRadius.pill,
  },
  pressHeaderBtnActive: {
    backgroundColor: RCColors.barnwood,
    borderColor: RCColors.barnwood,
  },
  pressHeaderBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.pine,
  },
  pressHeaderBtnTextActive: {
    color: RCColors.cream,
  },
  pressForm: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  pressFormTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.pineDark,
  },
  formSection: {
    gap: 5,
  },
  formLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.cream,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  chipActive: {
    backgroundColor: RCColors.pine,
    borderColor: RCColors.pine,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.ink,
  },
  chipTextActive: {
    color: RCColors.brass,
  },
  stakeConfirmRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  stakeInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stakeBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RCColors.cream,
    borderWidth: 1,
    borderColor: RCColors.border,
    borderRadius: RCRadius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dollar: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.barnwood,
    marginRight: 3,
  },
  stakeInput: {
    width: 44,
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.ink,
    textAlign: 'right',
    paddingVertical: 2,
  },
  confirmPressBtn: {
    backgroundColor: RCColors.barnwood,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RCRadius.md,
  },
  confirmPressText: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.cream,
  },
  holePressChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  activePressTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: RCColors.brassLight,
    borderWidth: 1,
    borderColor: RCColors.brass,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
  },
  activePressTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.barnwood,
  },
  matchupsWrap: {
    gap: 8,
  },
  matchBox: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    padding: 10,
    gap: 6,
  },
  matchTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  matchHeading: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.ink,
  },
  holeWinnerPill: {
    backgroundColor: RCColors.sageTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RCRadius.pill,
  },
  holeWinnerText: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.pine,
  },
  subMatchesList: {
    gap: 4,
  },
  subMatchRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: RCColors.stone,
  },
  subMatchLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: RCColors.inkMuted,
  },
  subMatchStatus: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.pineDark,
  },
  subMatchStatusPress: {
    color: RCColors.barnwood,
  },
});
