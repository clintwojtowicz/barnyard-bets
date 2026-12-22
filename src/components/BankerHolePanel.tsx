import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  BankerHoleEvent,
  computeBankerHoleMatchups,
} from '../engine/games/banker';
import {
  formatMoney,
  RCColors,
  RCRadius,
  RCShadow,
} from '../theme/raccoonCreek';
import { GameConfig, RoundState } from '../types/golf';

interface BankerHolePanelProps {
  round: RoundState;
  game: GameConfig;
  holeNumber: number;
  onUpdateEvent: (patch: BankerHoleEvent) => void;
}

export function BankerHolePanel({
  round,
  game,
  holeNumber,
  onUpdateEvent,
}: BankerHolePanelProps) {
  const [editingBanker, setEditingBanker] = useState(false);
  const [customBetInputs, setCustomBetInputs] = useState<
    Record<string, string>
  >({});

  const { context, matchups, bankerNetOnHole } = computeBankerHoleMatchups(
    round,
    game,
    holeNumber
  );

  // Reset edit mode and sync per-player bet inputs when switching holes or banker
  useEffect(() => {
    setEditingBanker(false);
  }, [holeNumber]);

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const m of matchups) {
      next[m.challengerId] = String(m.startingBet);
    }
    setCustomBetInputs(next);
  }, [holeNumber, context.resolvedBankerId]);

  const participants = round.players.filter((p) =>
    game.participantIds.includes(p.id)
  );
  const bankerPlayer = participants.find(
    (p) => p.id === context.resolvedBankerId
  );

  const isPar3 = context.par === 3;
  const isTrailingHole = context.isTrailingHole;
  const prevHoleLabel = context.prevHoleNumber ?? holeNumber - 1;
  const playerActionWord = isPar3 ? 'Triple (3×)' : 'Double (2×)';
  const playerActiveWord = isPar3 ? 'Tripled 3×' : 'Doubled 2×';
  const bankerActionWord = isPar3
    ? 'Banker Triple Back (3× All)'
    : 'Banker Double Back (2× All)';

  const selectBanker = (playerId: string) => {
    const nextPressedIds = (context.event.playerPressedIds ?? []).filter(
      (id) => id !== playerId
    );
    onUpdateEvent({
      ...context.event,
      bankerId: playerId,
      playerPressedIds: nextPressedIds,
    });
    setEditingBanker(false);
  };

  const declineBankerOption = (playerId: string) => {
    const existing = context.event.declinedIds ?? [];
    if (existing.includes(playerId)) return;
    onUpdateEvent({
      ...context.event,
      declinedIds: [...existing, playerId],
    });
  };

  const resetDeclines = () => {
    onUpdateEvent({
      ...context.event,
      declinedIds: [],
    });
  };

  const handleRandomBanker = (poolIds: string[]) => {
    if (poolIds.length === 0) return;
    const pick = poolIds[Math.floor(Math.random() * poolIds.length)];
    selectBanker(pick);
  };

  const toggleBankerPress = () => {
    onUpdateEvent({
      ...context.event,
      bankerId: context.resolvedBankerId ?? context.event.bankerId,
      bankerPressed: !context.event.bankerPressed,
    });
  };

  const togglePlayerPress = (challengerId: string) => {
    const existing = context.event.playerPressedIds ?? [];
    const has = existing.includes(challengerId);
    const next = has
      ? existing.filter((id) => id !== challengerId)
      : [...existing, challengerId];
    onUpdateEvent({
      ...context.event,
      bankerId: context.resolvedBankerId ?? context.event.bankerId,
      playerPressedIds: next,
    });
  };

  const setChallengerHoleBet = (
    challengerId: string,
    defaultBaseBet: number,
    amount: number | undefined
  ) => {
    const nextOverrides = { ...(context.event.playerBetOverrides ?? {}) };
    if (amount === undefined || Math.abs(amount - defaultBaseBet) < 0.001) {
      delete nextOverrides[challengerId];
    } else {
      nextOverrides[challengerId] = amount;
    }
    setCustomBetInputs((prev) => ({
      ...prev,
      [challengerId]: String(amount ?? defaultBaseBet),
    }));
    onUpdateEvent({
      ...context.event,
      bankerId: context.resolvedBankerId ?? context.event.bankerId,
      playerBetOverrides: nextOverrides,
    });
  };

  const handleChallengerCustomBet = (
    challengerId: string,
    defaultBaseBet: number,
    text: string
  ) => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    const normalized =
      parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
    setCustomBetInputs((prev) => ({ ...prev, [challengerId]: normalized }));
    const parsed = parseFloat(normalized);
    if (!Number.isNaN(parsed) && parsed > 0) {
      const nextOverrides = { ...(context.event.playerBetOverrides ?? {}) };
      if (Math.abs(parsed - defaultBaseBet) < 0.001) {
        delete nextOverrides[challengerId];
      } else {
        nextOverrides[challengerId] = parsed;
      }
      onUpdateEvent({
        ...context.event,
        bankerId: context.resolvedBankerId ?? context.event.bankerId,
        playerBetOverrides: nextOverrides,
      });
    }
  };

  const showPicker = !bankerPlayer || editingBanker;
  const tiedLowSet = new Set(context.prevHoleLowScorerIds);
  const nextTrailingOffer = context.trailingPriority.find((t) => !t.declined);

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.iconBox}>
            <Ionicons name="cash" size={16} color={RCColors.brass} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Banker • Hole {holeNumber}</Text>
            <Text style={styles.subtitle}>
              {game.useHandicaps ? 'Net' : 'Gross'} •{' '}
              {isPar3 ? 'Par 3: Triple (3×)' : 'Par 4/5: Double (2×)'} • Birdie
              2× / Eagle 3×
            </Text>
          </View>
        </View>

        {bankerPlayer && !editingBanker && (
          <Pressable
            onPress={() => setEditingBanker(true)}
            style={styles.changeBtn}
          >
            <Text style={styles.changeBtnText}>Change Banker</Text>
          </Pressable>
        )}
      </View>

      {/* Banker Selection Prompt */}
      {showPicker ? (
        <View style={styles.pickerBox}>
          {context.promptReason === 'hole_1' && (
            <Text style={styles.promptTitle}>
              Hole {holeNumber} Banker — Flip a tee or select who is Banker:
            </Text>
          )}
          {context.promptReason === 'tied_prev_hole' && (
            <Text style={styles.promptTitle}>
              Tied for low score ({context.prevHoleLowScore}) on Hole{' '}
              {prevHoleLabel} — who was first in the hole?
            </Text>
          )}
          {context.promptReason === 'trailing_priority' && (
            <Text style={styles.promptTitle}>
              Hole {holeNumber} Banker Option — Player down the most gets first
              choice:
            </Text>
          )}
          {context.promptReason === 'prev_unscored' && (
            <Text style={styles.promptTitle}>
              Pick Banker for Hole {holeNumber} (or score Hole {prevHoleLabel}{' '}
              to auto-detect low score):
            </Text>
          )}
          {editingBanker && context.promptReason === null && (
            <Text style={styles.promptTitle}>
              Select who is Banker on Hole {holeNumber}:
            </Text>
          )}

          {/* Holes 17 & 18 Priority Order (Down Most -> Up Most) */}
          {isTrailingHole && context.trailingPriority.length > 0 && (
            <View style={styles.trailingList}>
              {context.trailingPriority.map((entry, idx) => {
                const isOnClock = nextTrailingOffer?.playerId === entry.playerId;
                const playerObj = participants.find(
                  (p) => p.id === entry.playerId
                );
                return (
                  <View
                    key={entry.playerId}
                    style={[
                      styles.trailingRow,
                      isOnClock && styles.trailingRowActive,
                      entry.declined && styles.trailingRowDeclined,
                    ]}
                  >
                    <View style={styles.trailingLeft}>
                      <View
                        style={[
                          styles.rankBadge,
                          isOnClock && styles.rankBadgeActive,
                        ]}
                      >
                        <Text
                          style={[
                            styles.rankBadgeText,
                            isOnClock && styles.rankBadgeTextActive,
                          ]}
                        >
                          #{idx + 1}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.dot,
                          { backgroundColor: playerObj?.color ?? RCColors.pine },
                        ]}
                      />
                      <View>
                        <Text
                          style={[
                            styles.trailingName,
                            entry.declined && styles.trailingNameDeclined,
                          ]}
                        >
                          {entry.playerName}
                        </Text>
                        <Text
                          style={[
                            styles.trailingNet,
                            entry.netBeforeHole < 0 && {
                              color: RCColors.moneyNegative,
                            },
                            entry.netBeforeHole > 0 && {
                              color: RCColors.moneyPositive,
                            },
                          ]}
                        >
                          Banker thru Hole {prevHoleLabel}:{' '}
                          {formatMoney(entry.netBeforeHole)}
                        </Text>
                      </View>
                    </View>

                    <View style={styles.trailingActions}>
                      {entry.declined ? (
                        <Text style={styles.declinedTag}>Passed</Text>
                      ) : (
                        <>
                          <Pressable
                            style={styles.acceptBtn}
                            onPress={() => selectBanker(entry.playerId)}
                          >
                            <Text style={styles.acceptBtnText}>Be Banker</Text>
                          </Pressable>
                          {isOnClock &&
                            idx < context.trailingPriority.length - 1 && (
                              <Pressable
                                style={styles.passBtn}
                                onPress={() =>
                                  declineBankerOption(entry.playerId)
                                }
                              >
                                <Text style={styles.passBtnText}>Pass</Text>
                              </Pressable>
                            )}
                        </>
                      )}
                    </View>
                  </View>
                );
              })}

              {(context.event.declinedIds?.length ?? 0) > 0 && (
                <Pressable
                  style={styles.resetDeclinesBtn}
                  onPress={resetDeclines}
                >
                  <Text style={styles.resetDeclinesText}>
                    Reset passed options
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {/* Highlighted tied candidates on Holes 2-16 */}
          {!isTrailingHole && context.prevHoleLowScorerIds.length > 1 && (
            <View style={styles.candidateRow}>
              {participants
                .filter((p) => tiedLowSet.has(p.id))
                .map((p) => (
                  <Pressable
                    key={p.id}
                    style={styles.tiedCandidateBtn}
                    onPress={() => selectBanker(p.id)}
                  >
                    <View
                      style={[styles.dot, { backgroundColor: p.color }]}
                    />
                    <Text style={styles.tiedCandidateText}>{p.name}</Text>
                    <Text style={styles.tiedScoreTag}>
                      Low ({context.prevHoleLowScore})
                    </Text>
                  </Pressable>
                ))}
            </View>
          )}

          {/* All Players Direct Selector */}
          {!isTrailingHole && (
            <View style={styles.allPlayersGrid}>
              {participants.map((p) => {
                const isSelected = p.id === context.resolvedBankerId;
                return (
                  <Pressable
                    key={p.id}
                    testID={`banker-pick-${p.id}`}
                    style={[
                      styles.playerPickChip,
                      isSelected && styles.playerPickChipSelected,
                    ]}
                    onPress={() => selectBanker(p.id)}
                  >
                    <View style={[styles.dot, { backgroundColor: p.color }]} />
                    <Text
                      style={[
                        styles.playerPickText,
                        isSelected && styles.playerPickTextSelected,
                      ]}
                    >
                      {p.name}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={styles.pickerActions}>
            <Pressable
              style={styles.randomBtn}
              onPress={() =>
                handleRandomBanker(
                  context.prevHoleLowScorerIds.length > 1
                    ? context.prevHoleLowScorerIds
                    : participants.map((p) => p.id)
                )
              }
            >
              <Ionicons name="shuffle" size={16} color={RCColors.pineDark} />
              <Text style={styles.randomBtnText}>
                {context.isOpeningHole
                  ? 'Random Tee Flip'
                  : context.prevHoleLowScorerIds.length > 1
                  ? 'Random Among Tied'
                  : 'Random Select'}
              </Text>
            </Pressable>

            {editingBanker && (
              <Pressable
                style={styles.cancelEditBtn}
                onPress={() => setEditingBanker(false)}
              >
                <Text style={styles.cancelEditText}>Done</Text>
              </Pressable>
            )}
          </View>
        </View>
      ) : (
        /* Active Banker Action Panel */
        <View style={styles.activeBody}>
          {/* Current Banker Banner + Banker Double/Triple Back */}
          <View style={styles.bankerBanner}>
            <View style={styles.bankerIdentity}>
              <View
                style={[
                  styles.bankerDot,
                  { backgroundColor: bankerPlayer.color },
                ]}
              />
              <View style={{ flex: 1 }}>
                <Text style={styles.bankerName}>
                  {bankerPlayer.name} is Banker
                </Text>
                <Text style={styles.bankerOrigin}>
                  {context.autoSelectedFromPrevHole
                    ? `Low score (${context.prevHoleLowScore}) on Hole ${prevHoleLabel}`
                    : isTrailingHole
                    ? `Hole ${holeNumber} trailing-player option`
                    : context.isOpeningHole
                    ? 'Opening Hole Banker'
                    : `Selected for Hole ${holeNumber}`}
                </Text>
              </View>
              {matchups.some((m) => m.outcome !== 'pending') && (
                <Text
                  style={[
                    styles.bankerHoleNet,
                    bankerNetOnHole > 0 && { color: RCColors.moneyPositive },
                    bankerNetOnHole < 0 && { color: RCColors.moneyNegative },
                  ]}
                >
                  {formatMoney(bankerNetOnHole)}
                </Text>
              )}
            </View>

            <Pressable
              testID="banker-press"
              onPress={toggleBankerPress}
              style={[
                styles.bankerPressBtn,
                context.event.bankerPressed && styles.bankerPressBtnActive,
              ]}
            >
              <Ionicons
                name={context.event.bankerPressed ? 'flame' : 'flame-outline'}
                size={16}
                color={
                  context.event.bankerPressed ? RCColors.cream : RCColors.barnwood
                }
              />
              <Text
                style={[
                  styles.bankerPressText,
                  context.event.bankerPressed && styles.bankerPressTextActive,
                ]}
              >
                {bankerActionWord}
              </Text>
            </Pressable>
          </View>

          {/* 1-on-1 Matchup Rows with Individual Per-Hole Bet Selection */}
          <View style={styles.matchupsList}>
            {matchups.map((m) => (
              <View key={m.challengerId} style={styles.matchupCard}>
                {/* Top Row: Challenger Name, Effective Bet, Result */}
                <View style={styles.matchupTopRow}>
                  <View style={styles.challengerTitleWrap}>
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: m.challengerColor },
                      ]}
                    />
                    <Text style={styles.challengerName}>
                      vs {m.challengerName}
                    </Text>
                    <Text style={styles.liveStakeTag}>
                      (${m.effectiveStake}
                      {m.scoreBonusLabel ? ` • ${m.scoreBonusLabel}` : ''})
                    </Text>
                  </View>

                  <View style={styles.outcomeBox}>
                    {m.outcome === 'pending' && (
                      <Text style={styles.outcomePending}>—</Text>
                    )}
                    {m.outcome === 'tie' && (
                      <Text style={styles.outcomeTie}>Push</Text>
                    )}
                    {m.outcome === 'banker' && (
                      <Text style={styles.outcomeBanker}>
                        Banker +{formatMoney(m.bankerDelta, false)}
                      </Text>
                    )}
                    {m.outcome === 'challenger' && (
                      <Text style={styles.outcomeChallenger}>
                        {m.challengerName.split(' ')[0]} +
                        {formatMoney(m.challengerDelta, false)}
                      </Text>
                    )}
                  </View>
                </View>

                {/* Bottom Row: Challenger's Starting Bet ($1/$2/$3/custom) + Double/Triple */}
                <View style={styles.matchupControlsRow}>
                  <View style={styles.betControlsRow}>
                    {[1, 2, 3].map((preset) => {
                      const active = Math.abs(m.startingBet - preset) < 0.001;
                      return (
                        <Pressable
                          key={preset}
                          style={[
                            styles.betPresetPill,
                            active && styles.betPresetActive,
                          ]}
                          onPress={() =>
                            setChallengerHoleBet(
                              m.challengerId,
                              m.defaultBaseBet,
                              preset
                            )
                          }
                        >
                          <Text
                            style={[
                              styles.betPresetText,
                              active && styles.betPresetTextActive,
                            ]}
                          >
                            ${preset}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <View style={styles.customBetWrap}>
                      <Text style={styles.customDollar}>$</Text>
                      <TextInput
                        style={styles.customBetInput}
                        value={
                          customBetInputs[m.challengerId] ??
                          String(m.startingBet)
                        }
                        keyboardType="decimal-pad"
                        onChangeText={(t) =>
                          handleChallengerCustomBet(
                            m.challengerId,
                            m.defaultBaseBet,
                            t
                          )
                        }
                      />
                    </View>
                  </View>

                  <Pressable
                    testID={`banker-player-press-${m.challengerId}`}
                    onPress={() => togglePlayerPress(m.challengerId)}
                    style={[
                      styles.playerPressBtn,
                      m.playerPressed && styles.playerPressBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.playerPressText,
                        m.playerPressed && styles.playerPressTextActive,
                      ]}
                    >
                      {m.playerPressed ? playerActiveWord : playerActionWord}
                    </Text>
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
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
  changeBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.stone,
  },
  changeBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.barnwood,
  },
  pickerBox: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    padding: 12,
    gap: 10,
  },
  promptTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.pineDark,
    lineHeight: 18,
  },
  trailingList: {
    gap: 8,
  },
  trailingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 10,
    borderWidth: 1,
    borderColor: RCColors.border,
    gap: 8,
  },
  trailingRowActive: {
    borderColor: RCColors.brass,
    borderWidth: 1.5,
    backgroundColor: RCColors.brassLight,
  },
  trailingRowDeclined: {
    opacity: 0.55,
  },
  trailingLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  rankBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: RCColors.stone,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankBadgeActive: {
    backgroundColor: RCColors.pine,
  },
  rankBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.inkMuted,
  },
  rankBadgeTextActive: {
    color: RCColors.brass,
  },
  trailingName: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.ink,
  },
  trailingNameDeclined: {
    textDecorationLine: 'line-through',
  },
  trailingNet: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  trailingActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  acceptBtn: {
    backgroundColor: RCColors.pine,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RCRadius.sm,
  },
  acceptBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.cream,
  },
  passBtn: {
    backgroundColor: RCColors.cream,
    borderWidth: 1,
    borderColor: RCColors.barnwood,
    paddingHorizontal: 9,
    paddingVertical: 7,
    borderRadius: RCRadius.sm,
  },
  passBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.barnwood,
  },
  declinedTag: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.inkSubtle,
  },
  resetDeclinesBtn: {
    alignSelf: 'flex-start',
    paddingVertical: 2,
  },
  resetDeclinesText: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.creek,
  },
  candidateRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tiedCandidateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RCColors.brassLight,
    borderWidth: 1.5,
    borderColor: RCColors.brass,
    borderRadius: RCRadius.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  tiedCandidateText: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.ink,
  },
  tiedScoreTag: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.barnwood,
  },
  allPlayersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  playerPickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RCColors.cream,
    borderWidth: 1,
    borderColor: RCColors.border,
    borderRadius: RCRadius.pill,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  playerPickChipSelected: {
    backgroundColor: RCColors.pine,
    borderColor: RCColors.pine,
  },
  playerPickText: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.ink,
  },
  playerPickTextSelected: {
    color: RCColors.cream,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  pickerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  randomBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RCColors.brass,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RCRadius.md,
  },
  randomBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.pineDark,
  },
  cancelEditBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelEditText: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  activeBody: {
    gap: 10,
  },
  bankerBanner: {
    backgroundColor: RCColors.sageTint,
    borderRadius: RCRadius.md,
    padding: 10,
    gap: 8,
  },
  bankerIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  bankerDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  bankerName: {
    fontSize: 15,
    fontWeight: '800',
    color: RCColors.pineDark,
  },
  bankerOrigin: {
    fontSize: 11,
    color: RCColors.inkMuted,
    fontWeight: '600',
  },
  bankerHoleNet: {
    fontSize: 15,
    fontWeight: '800',
    color: RCColors.inkMuted,
  },
  bankerPressBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: RCColors.cream,
    borderWidth: 1.5,
    borderColor: RCColors.barnwood,
    borderRadius: RCRadius.sm,
    paddingVertical: 8,
  },
  bankerPressBtnActive: {
    backgroundColor: RCColors.barnwood,
  },
  bankerPressText: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.barnwood,
  },
  bankerPressTextActive: {
    color: RCColors.cream,
  },
  matchupsList: {
    gap: 8,
  },
  matchupCard: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  matchupTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  challengerTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    flexWrap: 'wrap',
  },
  challengerName: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.ink,
  },
  liveStakeTag: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  matchupControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  betControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  betPresetPill: {
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.cream,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  betPresetActive: {
    backgroundColor: RCColors.pine,
    borderColor: RCColors.pine,
  },
  betPresetText: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.ink,
  },
  betPresetTextActive: {
    color: RCColors.brass,
  },
  customBetWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.sm,
    borderWidth: 1,
    borderColor: RCColors.border,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  customDollar: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.barnwood,
    marginRight: 2,
  },
  customBetInput: {
    width: 38,
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.ink,
    textAlign: 'right',
    paddingVertical: 1,
  },
  playerPressBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.cream,
    borderWidth: 1,
    borderColor: RCColors.pine,
  },
  playerPressBtnActive: {
    backgroundColor: RCColors.pine,
    borderColor: RCColors.pine,
  },
  playerPressText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.pine,
  },
  playerPressTextActive: {
    color: RCColors.brass,
  },
  outcomeBox: {
    minWidth: 74,
    alignItems: 'flex-end',
  },
  outcomePending: {
    fontSize: 12,
    color: RCColors.inkSubtle,
  },
  outcomeTie: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  outcomeBanker: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.pine,
  },
  outcomeChallenger: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.barnwood,
  },
});
