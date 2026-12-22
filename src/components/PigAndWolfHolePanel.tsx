import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
  computeAllPigWolfHoles,
  PigWolfHoleEvent,
} from '../engine/games/pigAndWolf';
import {
  formatMoney,
  RCColors,
  RCRadius,
  RCShadow,
} from '../theme/raccoonCreek';
import { GameConfig, RoundState } from '../types/golf';

interface PigAndWolfHolePanelProps {
  round: RoundState;
  game: GameConfig;
  holeNumber: number;
  onUpdateEvent: (patch: PigWolfHoleEvent) => void;
}

export function PigAndWolfHolePanel({
  round,
  game,
  holeNumber,
  onUpdateEvent,
}: PigAndWolfHolePanelProps) {
  const [editingWolf, setEditingWolf] = useState(false);
  const [editingBet, setEditingBet] = useState(false);
  const [betInputText, setBetInputText] = useState('');

  const allHoles = computeAllPigWolfHoles(round, game);
  const holeResult = allHoles.find((h) => h.holeNumber === holeNumber);

  useEffect(() => {
    setEditingWolf(false);
    setEditingBet(false);
  }, [holeNumber]);

  useEffect(() => {
    if (holeResult) {
      setBetInputText(String(holeResult.holeStartingBet));
    }
  }, [holeNumber, holeResult?.holeStartingBet]);

  if (!holeResult) return null;

  const participants = round.players.filter((p) =>
    game.participantIds.includes(p.id)
  );
  const wolfPlayer = participants.find(
    (p) => p.id === holeResult.resolvedWolfId
  );

  const selectWolf = (playerId: string) => {
    const clearPartner =
      holeResult.event.partnerId === playerId
        ? { partnerId: undefined, mode: undefined }
        : {};
    onUpdateEvent({
      ...holeResult.event,
      wolfId: playerId,
      ...clearPartner,
    });
    setEditingWolf(false);
  };

  const selectPartner = (partnerId: string) => {
    onUpdateEvent({
      ...holeResult.event,
      wolfId: holeResult.resolvedWolfId ?? holeResult.event.wolfId,
      mode: 'partner',
      partnerId,
    });
  };

  const selectLoneWolf = () => {
    onUpdateEvent({
      ...holeResult.event,
      wolfId: holeResult.resolvedWolfId ?? holeResult.event.wolfId,
      mode: 'lone_wolf',
      partnerId: undefined,
    });
  };

  const togglePigCall = () => {
    if (!holeResult.event.partnerId) return;
    onUpdateEvent({
      ...holeResult.event,
      wolfId: holeResult.resolvedWolfId ?? holeResult.event.wolfId,
      mode: holeResult.mode === 'pig' ? 'partner' : 'pig',
    });
  };

  const applyBet = (makeDefaultForward: boolean) => {
    const cleaned = betInputText.replace(/[^0-9.]/g, '');
    const parsed = parseFloat(cleaned);
    if (Number.isNaN(parsed) || parsed <= 0) return;

    if (makeDefaultForward) {
      onUpdateEvent({
        ...holeResult.event,
        betOverride: undefined,
        newDefaultBetFromHere: parsed,
      });
    } else {
      onUpdateEvent({
        ...holeResult.event,
        betOverride:
          parsed === holeResult.runningDefaultBet ? undefined : parsed,
      });
    }
    setEditingBet(false);
  };

  const resetHoleBet = () => {
    onUpdateEvent({
      ...holeResult.event,
      betOverride: undefined,
      newDefaultBetFromHere: undefined,
    });
    setEditingBet(false);
  };

  const showWolfPicker = !wolfPlayer || editingWolf;
  const tiedSet = new Set(holeResult.tiedTrailingIds);

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.iconBox}>
            <Ionicons name="paw" size={16} color={RCColors.brass} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Pig & Wolf • Hole {holeNumber}</Text>
            <Text style={styles.subtitle}>
              Bet ${holeResult.holeStartingBet}
              {holeResult.isNewDefaultHere
                ? ' (New Default →)'
                : holeResult.isBetOverridden
                ? ' (Hole Override)'
                : ''}{' '}
              • Lone/Pig 2× • Birdie 2× / Eagle 3×
            </Text>
          </View>
        </View>

        <View style={styles.headerBtns}>
          <Pressable
            onPress={() => setEditingBet((v) => !v)}
            style={styles.smallBtn}
          >
            <Text style={styles.smallBtnText}>${holeResult.holeStartingBet}</Text>
          </Pressable>
          {wolfPlayer && !editingWolf && (
            <Pressable
              onPress={() => setEditingWolf(true)}
              style={styles.smallBtn}
            >
              <Text style={styles.smallBtnText}>Wolf</Text>
            </Pressable>
          )}
        </View>
      </View>

      {/* Bet Override / New Default Going Forward Drawer */}
      {editingBet && (
        <View style={styles.betDrawer}>
          <Text style={styles.drawerTitle}>
            Change Starting Bet on Hole {holeNumber}
          </Text>
          <View style={styles.betInputRow}>
            <View style={styles.betInputBox}>
              <Text style={styles.dollar}>$</Text>
              <TextInput
                style={styles.betInput}
                value={betInputText}
                keyboardType="decimal-pad"
                onChangeText={setBetInputText}
              />
            </View>
            <Pressable
              style={styles.thisHoleBtn}
              onPress={() => applyBet(false)}
            >
              <Text style={styles.thisHoleBtnText}>This Hole Only</Text>
            </Pressable>
            <Pressable
              style={styles.forwardBtn}
              onPress={() => applyBet(true)}
            >
              <Text style={styles.forwardBtnText}>Default Going Forward</Text>
            </Pressable>
          </View>

          {(holeResult.isBetOverridden || holeResult.isNewDefaultHere) && (
            <Pressable onPress={resetHoleBet} style={styles.resetBetLink}>
              <Text style={styles.resetBetLinkText}>
                Reset bet override on Hole {holeNumber}
              </Text>
            </Pressable>
          )}
        </View>
      )}

      {/* Wolf Selection / Override */}
      {showWolfPicker ? (
        <View style={styles.pickerBox}>
          <Text style={styles.promptTitle}>
            {holeResult.needsWolfSelection &&
            holeResult.tiedTrailingIds.length > 1
              ? `Hole ${holeNumber} Trailing Wolf — Tied for most down! Tap who is Wolf:`
              : `Select Wolf for Hole ${holeNumber}:`}
          </Text>

          <View style={styles.chipRow}>
            {participants.map((p) => {
              const isTied = tiedSet.has(p.id);
              const isSelected = p.id === holeResult.resolvedWolfId;
              return (
                <Pressable
                  key={p.id}
                  style={[
                    styles.pickChip,
                    isTied && styles.pickChipTied,
                    isSelected && styles.pickChipSelected,
                  ]}
                  onPress={() => selectWolf(p.id)}
                >
                  <View style={[styles.dot, { backgroundColor: p.color }]} />
                  <Text
                    style={[
                      styles.pickChipText,
                      isSelected && styles.pickChipTextSelected,
                    ]}
                  >
                    {p.name}
                    {isTied ? ' (Down Most)' : ''}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : (
        <View style={styles.activeBody}>
          {/* Wolf Banner */}
          <View style={styles.wolfBanner}>
            <View
              style={[styles.dot, { backgroundColor: wolfPlayer.color }]}
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.wolfName}>{wolfPlayer.name} is Wolf</Text>
              <Text style={styles.wolfOrigin}>
                {holeResult.isTrailingWolfHole
                  ? `Trailing player Wolf (Hole ${holeNumber})`
                  : `Rotation Wolf (Hole ${holeNumber})`}
              </Text>
            </View>
            {holeResult.scoreBonusLabel && (
              <View style={styles.bonusPill}>
                <Text style={styles.bonusPillText}>
                  {holeResult.scoreBonusLabel}
                </Text>
              </View>
            )}
          </View>

          {/* Pick Partner OR Lone Wolf */}
          <View style={styles.actionSection}>
            <Text style={styles.actionLabel}>
              Wolf picks a partner or goes Lone Wolf (2×):
            </Text>
            <View style={styles.chipRow}>
              {participants
                .filter((p) => p.id !== wolfPlayer.id)
                .map((p) => {
                  const chosen =
                    (holeResult.mode === 'partner' ||
                      holeResult.mode === 'pig') &&
                    holeResult.event.partnerId === p.id;
                  return (
                    <Pressable
                      key={p.id}
                      style={[
                        styles.pickChip,
                        chosen && styles.pickChipSelected,
                      ]}
                      onPress={() => selectPartner(p.id)}
                    >
                      <View
                        style={[styles.dot, { backgroundColor: p.color }]}
                      />
                      <Text
                        style={[
                          styles.pickChipText,
                          chosen && styles.pickChipTextSelected,
                        ]}
                      >
                        {p.name.split(' ')[0]}
                      </Text>
                    </Pressable>
                  );
                })}

              <Pressable
                style={[
                  styles.loneWolfBtn,
                  holeResult.mode === 'lone_wolf' && styles.loneWolfBtnActive,
                ]}
                onPress={selectLoneWolf}
              >
                <Ionicons
                  name="flame"
                  size={14}
                  color={
                    holeResult.mode === 'lone_wolf'
                      ? RCColors.cream
                      : RCColors.barnwood
                  }
                />
                <Text
                  style={[
                    styles.loneWolfText,
                    holeResult.mode === 'lone_wolf' &&
                      styles.loneWolfTextActive,
                  ]}
                >
                  Lone Wolf (2×)
                </Text>
              </Pressable>
            </View>

            {/* Partner PIG Call Button (appears once Wolf picks a partner) */}
            {(holeResult.mode === 'partner' || holeResult.mode === 'pig') &&
              holeResult.event.partnerId && (
                <Pressable
                  onPress={togglePigCall}
                  style={[
                    styles.pigBtn,
                    holeResult.mode === 'pig' && styles.pigBtnActive,
                  ]}
                >
                  <Ionicons
                    name={holeResult.mode === 'pig' ? 'flash' : 'flash-outline'}
                    size={16}
                    color={
                      holeResult.mode === 'pig'
                        ? RCColors.cream
                        : RCColors.barnwood
                    }
                  />
                  <Text
                    style={[
                      styles.pigBtnText,
                      holeResult.mode === 'pig' && styles.pigBtnTextActive,
                    ]}
                  >
                    {holeResult.mode === 'pig'
                      ? `${
                          participants
                            .find((p) => p.id === holeResult.event.partnerId)
                            ?.name.split(' ')[0] ?? 'Partner'
                        } Called PIG! (Solo 2×) — Tap to Undo`
                      : `${
                          participants
                            .find((p) => p.id === holeResult.event.partnerId)
                            ?.name.split(' ')[0] ?? 'Partner'
                        } Calls PIG! (Go Solo 2×)`}
                  </Text>
                </Pressable>
              )}
          </View>

          {/* Live Matchup & Payout Preview */}
          {holeResult.teamAIds.length > 0 && holeResult.teamBIds.length > 0 && (
            <View style={styles.payoutCard}>
              <View style={styles.payoutTop}>
                <Text style={styles.matchupTeams}>
                  {holeResult.teamALabel} vs {holeResult.teamBLabel}
                </Text>
                <Text style={styles.potBadge}>Pot ${holeResult.potTotal}</Text>
              </View>

              <View style={styles.payoutDetailRow}>
                <Text style={styles.payoutSplitText}>
                  {holeResult.teamAIds.length}v{holeResult.teamBIds.length}:{' '}
                  {holeResult.teamALabel} ±
                  {formatMoney(holeResult.teamAWinPerPlayer, false)} ea •{' '}
                  {holeResult.teamBLabel} ±
                  {formatMoney(holeResult.teamBWinPerPlayer, false)} ea
                </Text>
              </View>

              {holeResult.winner !== 'pending' && (
                <View style={styles.resultStrip}>
                  <Text style={styles.resultStripText}>
                    {holeResult.summary}
                  </Text>
                </View>
              )}
            </View>
          )}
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
    borderColor: RCColors.barnwood,
    gap: 10,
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
    backgroundColor: RCColors.barnwood,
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
  headerBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  smallBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.stone,
  },
  smallBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.barnwood,
  },
  betDrawer: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  drawerTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.pineDark,
  },
  betInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  betInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.sm,
    borderWidth: 1,
    borderColor: RCColors.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  dollar: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.barnwood,
    marginRight: 3,
  },
  betInput: {
    width: 42,
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.ink,
    textAlign: 'right',
    paddingVertical: 2,
  },
  thisHoleBtn: {
    flex: 1,
    backgroundColor: RCColors.cream,
    borderWidth: 1,
    borderColor: RCColors.pine,
    borderRadius: RCRadius.sm,
    paddingVertical: 8,
    alignItems: 'center',
  },
  thisHoleBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.pine,
  },
  forwardBtn: {
    flex: 1.1,
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.sm,
    paddingVertical: 8,
    alignItems: 'center',
  },
  forwardBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.cream,
  },
  resetBetLink: {
    alignSelf: 'flex-start',
  },
  resetBetLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.creek,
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
  },
  activeBody: {
    gap: 10,
  },
  wolfBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: RCColors.sageTint,
    borderRadius: RCRadius.md,
    padding: 10,
  },
  wolfName: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.pineDark,
  },
  wolfOrigin: {
    fontSize: 11,
    color: RCColors.inkMuted,
    fontWeight: '600',
  },
  bonusPill: {
    backgroundColor: RCColors.brassLight,
    borderWidth: 1,
    borderColor: RCColors.brass,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RCRadius.pill,
  },
  bonusPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.barnwood,
  },
  actionSection: {
    gap: 8,
  },
  actionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  pickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RCColors.parchment,
    borderWidth: 1,
    borderColor: RCColors.border,
    borderRadius: RCRadius.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  pickChipTied: {
    backgroundColor: RCColors.brassLight,
    borderColor: RCColors.brass,
    borderWidth: 1.5,
  },
  pickChipSelected: {
    backgroundColor: RCColors.pine,
    borderColor: RCColors.pine,
  },
  pickChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.ink,
  },
  pickChipTextSelected: {
    color: RCColors.cream,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  loneWolfBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: RCColors.brassLight,
    borderWidth: 1.5,
    borderColor: RCColors.barnwood,
    borderRadius: RCRadius.pill,
    paddingHorizontal: 11,
    paddingVertical: 7,
  },
  loneWolfBtnActive: {
    backgroundColor: RCColors.barnwood,
  },
  loneWolfText: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.barnwood,
  },
  loneWolfTextActive: {
    color: RCColors.cream,
  },
  pigBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: RCColors.cream,
    borderWidth: 1.5,
    borderColor: RCColors.barnwood,
    borderRadius: RCRadius.sm,
    paddingVertical: 9,
    paddingHorizontal: 10,
  },
  pigBtnActive: {
    backgroundColor: RCColors.barnwood,
  },
  pigBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.barnwood,
  },
  pigBtnTextActive: {
    color: RCColors.cream,
  },
  payoutCard: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    padding: 10,
    gap: 6,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  payoutTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  matchupTeams: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.ink,
    flex: 1,
  },
  potBadge: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.pine,
    backgroundColor: RCColors.sageTint,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RCRadius.pill,
  },
  payoutDetailRow: {
    flexDirection: 'row',
  },
  payoutSplitText: {
    fontSize: 11,
    fontWeight: '600',
    color: RCColors.inkMuted,
  },
  resultStrip: {
    backgroundColor: RCColors.sageTint,
    borderRadius: RCRadius.sm,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  resultStripText: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.pineDark,
  },
});
