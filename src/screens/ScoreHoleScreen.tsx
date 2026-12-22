import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BankerHolePanel } from '../components/BankerHolePanel';
import { MatchPlayHolePanel } from '../components/MatchPlayHolePanel';
import { NinePointHolePanel } from '../components/NinePointHolePanel';
import { PigAndWolfHolePanel } from '../components/PigAndWolfHolePanel';
import { ScoreBadge } from '../components/ScoreBadge';
import { VegasHolePanel } from '../components/VegasHolePanel';
import { getHole, getRoundHoleOrder } from '../data/raccoonCreekCourse';
import {
  getPlayerNetScore,
  getPlayerRoundTotals,
  getStrokesOnHole,
} from '../engine/handicap';
import {
  formatMoney,
  formatToPar,
  RCColors,
  RCLayout,
  RCRadius,
  RCShadow,
  RCSpacing,
} from '../theme/raccoonCreek';
import { RoundEvaluation, RoundState } from '../types/golf';

interface ScoreHoleScreenProps {
  round: RoundState;
  evaluation: RoundEvaluation;
  onSelectHole: (holeNumber: number) => void;
  onSetScore: (
    playerId: string,
    holeNumber: number,
    strokes: number | null
  ) => void;
  onCommitHoleAndAdvance: (
    holeNumber: number,
    defaultPar: number,
    nextHoleNumber: number | null
  ) => void;
  onUpdateHoleEvent: (
    holeNumber: number,
    gameId: string,
    eventData: Record<string, unknown>
  ) => void;
  onOpenStandings: () => void;
}

export function ScoreHoleScreen({
  round,
  evaluation,
  onSelectHole,
  onSetScore,
  onCommitHoleAndAdvance,
  onUpdateHoleEvent,
  onOpenStandings,
}: ScoreHoleScreenProps) {
  const holeNumber = round.currentHole;
  const hole = getHole(holeNumber);
  const holeOrder = getRoundHoleOrder(round.startingHole);
  const currentPlayIdx = Math.max(0, holeOrder.indexOf(holeNumber));
  const prevHoleNumber =
    currentPlayIdx > 0 ? holeOrder[currentPlayIdx - 1] : null;
  const nextHoleNumber =
    currentPlayIdx < holeOrder.length - 1
      ? holeOrder[currentPlayIdx + 1]
      : null;
  const primaryTee = round.players[0]?.tee ?? 'blue';
  const yardage = hole.yardages[primaryTee];
  const anyNetGame = round.games.some((g) => g.enabled && g.useHandicaps);
  const activeBankerGame = round.games.find(
    (g) => g.enabled && g.type === 'banker'
  );
  const activeMatchPlayGames = round.games.filter(
    (g) =>
      g.enabled &&
      (g.type === 'match_play_individual' || g.type === 'match_play_2v2')
  );
  const activeNinePointGame = round.games.find(
    (g) => g.enabled && g.type === 'nine_point'
  );
  const activePigWolfGame = round.games.find(
    (g) => g.enabled && g.type === 'pig_and_wolf'
  );
  const activeVegasGame = round.games.find(
    (g) => g.enabled && g.type === 'vegas'
  );

  const isHoleFullyScored = (h: number) =>
    round.players.every(
      (p) =>
        round.scores[p.id]?.[h] !== null &&
        round.scores[p.id]?.[h] !== undefined
    );

  const adjustScore = (playerId: string, delta: number) => {
    const current = round.scores[playerId]?.[holeNumber] ?? null;
    if (current === null) {
      const initial = Math.max(1, Math.min(15, hole.par + delta));
      onSetScore(playerId, holeNumber, initial);
      return;
    }
    const next = Math.max(1, Math.min(15, current + delta));
    onSetScore(playerId, holeNumber, next);
  };

  return (
    <View style={styles.container}>
      {/* Horizontal 1-18 Hole Selector Ribbon */}
      <View style={styles.ribbonWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.ribbonContent}
        >
          {holeOrder.map((hNum) => {
            const active = hNum === holeNumber;
            const done = isHoleFullyScored(hNum);
            return (
              <Pressable
                key={hNum}
                onPress={() => onSelectHole(hNum)}
                style={[
                  styles.holePill,
                  active && styles.holePillActive,
                  !active && done && styles.holePillDone,
                ]}
              >
                <Text
                  style={[
                    styles.holePillNum,
                    active && styles.holePillNumActive,
                    !active && done && styles.holePillNumDone,
                  ]}
                >
                  {hNum}
                </Text>
                {done && (
                  <View
                    style={[
                      styles.holeDoneDot,
                      active && { backgroundColor: RCColors.roosterRed },
                    ]}
                  />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollOuter}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.scrollContent}>
          {/* Modern Hole Banner */}
          <View style={styles.holeBanner}>
            <View style={styles.holeBannerTop}>
              <View>
                <Text style={styles.holeNineTag}>
                  {holeNumber <= 9 ? 'FRONT NINE' : 'BACK NINE'} • RACCOON CREEK
                </Text>
                <Text style={styles.holeHeading}>Hole {hole.number}</Text>
              </View>
              <View style={styles.holeStatsRow}>
                <View style={styles.holeStatBox}>
                  <Text style={styles.holeStatLabel}>PAR</Text>
                  <Text style={styles.holeStatVal}>{hole.par}</Text>
                </View>
                <View style={styles.holeStatBox}>
                  <Text style={styles.holeStatLabel}>HCP</Text>
                  <Text style={styles.holeStatVal}>{hole.handicap}</Text>
                </View>
                <View style={styles.holeStatBox}>
                  <Text style={styles.holeStatLabel}>
                    {primaryTee.toUpperCase()}
                  </Text>
                  <Text style={styles.holeStatVal}>{yardage}</Text>
                </View>
              </View>
            </View>
            {hole.note ? <Text style={styles.holeNote}>{hole.note}</Text> : null}
          </View>

          {/* Player Score Entry Cards */}
          <View style={styles.playersWrap}>
            {round.players.map((player) => {
              const gross = round.scores[player.id]?.[holeNumber] ?? null;
              const strokes = getStrokesOnHole(player.handicap, hole.handicap);
              const net = getPlayerNetScore(gross, player.handicap, holeNumber);
              const totals = getPlayerRoundTotals(round, player);
              const playerNetMoney = evaluation.totalNetByPlayer[player.id] ?? 0;

              return (
                <View key={player.id} style={styles.playerScoreCard}>
                  <View style={styles.playerInfoCol}>
                    <View style={styles.playerNameRow}>
                      <View
                        style={[
                          styles.colorStripe,
                          { backgroundColor: player.color },
                        ]}
                      />
                      <Text style={styles.playerName} numberOfLines={1}>
                        {player.name}
                      </Text>
                      {anyNetGame && strokes > 0 && (
                        <View style={styles.strokePips}>
                          {Array.from({ length: strokes }).map((_, idx) => (
                            <View key={idx} style={styles.strokePip} />
                          ))}
                        </View>
                      )}
                    </View>

                    <View style={styles.playerSubRow}>
                      <Text style={styles.playerSubText}>
                        {totals.holesPlayed > 0
                          ? `${formatToPar(totals.grossToPar)} (${totals.grossTotal})`
                          : `HCP ${player.handicap}`}
                      </Text>
                      <View
                        style={[
                          styles.moneyMiniPill,
                          playerNetMoney > 0 && {
                            backgroundColor: RCColors.moneyPositiveBg,
                          },
                          playerNetMoney < 0 && {
                            backgroundColor: RCColors.moneyNegativeBg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.playerMoneyTag,
                            playerNetMoney > 0 && {
                              color: RCColors.moneyPositive,
                            },
                            playerNetMoney < 0 && {
                              color: RCColors.moneyNegative,
                            },
                          ]}
                        >
                          {formatMoney(playerNetMoney)}
                        </Text>
                      </View>
                    </View>
                  </View>

                  {/* Large Thumb-Friendly Stepper */}
                  <View style={styles.stepperCol}>
                    <View style={styles.stepperRow}>
                      <Pressable
                        testID={`score-minus-${player.id}`}
                        style={({ pressed }) => [
                          styles.stepBtn,
                          pressed && styles.stepBtnPressed,
                        ]}
                        onPress={() => adjustScore(player.id, -1)}
                      >
                        <Ionicons name="remove" size={22} color={RCColors.pine} />
                      </Pressable>

                      <Pressable
                        testID={`score-value-${player.id}`}
                        style={styles.scoreCenterTap}
                        onPress={() => {
                          if (gross === null) {
                            onSetScore(player.id, holeNumber, hole.par);
                          }
                        }}
                      >
                        {gross !== null ? (
                          <ScoreBadge score={gross} par={hole.par} size="md" />
                        ) : (
                          <View style={styles.parDefaultBox}>
                            <Text style={styles.parDefaultNum}>{hole.par}</Text>
                            <Text style={styles.parDefaultSub}>Par</Text>
                          </View>
                        )}
                      </Pressable>

                      <Pressable
                        testID={`score-plus-${player.id}`}
                        style={({ pressed }) => [
                          styles.stepBtn,
                          pressed && styles.stepBtnPressed,
                        ]}
                        onPress={() => adjustScore(player.id, 1)}
                      >
                        <Ionicons name="add" size={22} color={RCColors.pine} />
                      </Pressable>
                    </View>

                    {anyNetGame && net !== null && strokes !== 0 && (
                      <Text style={styles.netHint}>Net {net}</Text>
                    )}
                  </View>
                </View>
              );
            })}
          </View>

          {/* Active Game Hole Panels */}
          {activeBankerGame && (
            <BankerHolePanel
              round={round}
              game={activeBankerGame}
              holeNumber={holeNumber}
              onUpdateEvent={(eventData) =>
                onUpdateHoleEvent(
                  holeNumber,
                  activeBankerGame.id,
                  eventData as Record<string, unknown>
                )
              }
            />
          )}

          {activeMatchPlayGames.map((mpGame) => (
            <MatchPlayHolePanel
              key={mpGame.id}
              round={round}
              game={mpGame}
              holeNumber={holeNumber}
              onUpdateEvent={(eventData) =>
                onUpdateHoleEvent(holeNumber, mpGame.id, eventData)
              }
            />
          ))}

          {activeNinePointGame && (
            <NinePointHolePanel
              round={round}
              game={activeNinePointGame}
              holeNumber={holeNumber}
            />
          )}

          {activePigWolfGame && (
            <PigAndWolfHolePanel
              round={round}
              game={activePigWolfGame}
              holeNumber={holeNumber}
              onUpdateEvent={(eventData) =>
                onUpdateHoleEvent(
                  holeNumber,
                  activePigWolfGame.id,
                  eventData as Record<string, unknown>
                )
              }
            />
          )}

          {activeVegasGame && (
            <VegasHolePanel
              round={round}
              game={activeVegasGame}
              holeNumber={holeNumber}
            />
          )}

          {/* Live Games Snapshot Strip */}
          <Pressable style={styles.liveStripCard} onPress={onOpenStandings}>
            <View style={styles.liveStripHeader}>
              <View style={styles.liveStripTitleRow}>
                <Text style={styles.liveStripEmoji}>🐓</Text>
                <Text style={styles.liveStripTitle}>
                  Active Games ({evaluation.gameStandings.length})
                </Text>
              </View>
              <Text style={styles.liveStripLink}>Open The Roost →</Text>
            </View>
            {evaluation.gameStandings.map((g) => (
              <View key={g.gameId} style={styles.liveGameLine}>
                <Text style={styles.liveGameName}>{g.title}</Text>
                <Text style={styles.liveGameStatus} numberOfLines={1}>
                  {g.statusHeadline}
                </Text>
              </View>
            ))}
          </Pressable>

          {/* Prev / Next Hole Navigation */}
          <View style={styles.navRow}>
            <Pressable
              testID="prev-hole"
              disabled={prevHoleNumber === null}
              onPress={() => {
                if (prevHoleNumber !== null) onSelectHole(prevHoleNumber);
              }}
              style={[
                styles.navBtnSecondary,
                prevHoleNumber === null && styles.navBtnDisabled,
              ]}
            >
              <Ionicons name="chevron-back" size={18} color={RCColors.pine} />
              <Text style={styles.navBtnSecondaryText}>
                {prevHoleNumber !== null ? `Hole ${prevHoleNumber}` : 'Start'}
              </Text>
            </Pressable>

            <Pressable
              testID="next-hole"
              onPress={() =>
                onCommitHoleAndAdvance(holeNumber, hole.par, nextHoleNumber)
              }
              style={styles.navBtnPrimary}
            >
              <Text style={styles.navBtnPrimaryText}>
                {nextHoleNumber !== null
                  ? `Next: Hole ${nextHoleNumber}`
                  : 'Save & Final Ledger'}
              </Text>
              <Ionicons
                name={
                  nextHoleNumber !== null ? 'chevron-forward' : 'trophy-outline'
                }
                size={18}
                color={RCColors.white}
              />
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: RCColors.parchment,
  },
  ribbonWrap: {
    backgroundColor: RCColors.pineDark,
    paddingVertical: 10,
  },
  ribbonContent: {
    paddingHorizontal: RCSpacing.md,
    gap: 7,
  },
  holePill: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  holePillActive: {
    backgroundColor: RCColors.white,
    borderWidth: 2,
    borderColor: RCColors.roosterRed,
  },
  holePillDone: {
    backgroundColor: RCColors.fairway,
  },
  holePillNum: {
    fontSize: 13,
    fontWeight: '700',
    color: '#BBD2C7',
    fontVariant: ['tabular-nums'],
  },
  holePillNumActive: {
    color: RCColors.pineDark,
    fontWeight: '900',
  },
  holePillNumDone: {
    color: RCColors.white,
  },
  holeDoneDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: RCColors.brass,
    position: 'absolute',
    bottom: 4,
  },
  scroll: {
    flex: 1,
  },
  scrollOuter: {
    padding: RCSpacing.lg,
    paddingBottom: 32,
  },
  scrollContent: {
    width: '100%',
    maxWidth: RCLayout.maxContentWidth,
    alignSelf: 'center',
    gap: 14,
  },
  holeBanner: {
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.xl,
    padding: 18,
    gap: 8,
    ...RCShadow.raised,
  },
  holeBannerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  holeNineTag: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: RCColors.brass,
  },
  holeHeading: {
    fontSize: 30,
    fontWeight: '900',
    color: RCColors.white,
    letterSpacing: -0.6,
  },
  holeStatsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  holeStatBox: {
    backgroundColor: 'rgba(255,255,255,0.09)',
    borderRadius: RCRadius.md,
    paddingHorizontal: 11,
    paddingVertical: 7,
    alignItems: 'center',
    minWidth: 52,
  },
  holeStatLabel: {
    fontSize: 9,
    fontWeight: '800',
    color: '#A7C4B5',
    letterSpacing: 0.6,
  },
  holeStatVal: {
    fontSize: 18,
    fontWeight: '900',
    color: RCColors.white,
    fontVariant: ['tabular-nums'],
  },
  holeNote: {
    fontSize: 12,
    color: '#C7DDD3',
    fontStyle: 'italic',
  },
  playersWrap: {
    gap: 10,
  },
  playerScoreCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: RCColors.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    ...RCShadow.card,
  },
  playerInfoCol: {
    flex: 1,
    gap: 5,
  },
  playerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorStripe: {
    width: 4,
    height: 20,
    borderRadius: 2,
  },
  playerName: {
    fontSize: 16,
    fontWeight: '800',
    color: RCColors.ink,
    flexShrink: 1,
  },
  strokePips: {
    flexDirection: 'row',
    gap: 3,
    alignItems: 'center',
  },
  strokePip: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: RCColors.roosterRed,
  },
  playerSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 12,
  },
  playerSubText: {
    fontSize: 12,
    color: RCColors.inkMuted,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  moneyMiniPill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.stone,
  },
  playerMoneyTag: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  stepperCol: {
    alignItems: 'center',
    gap: 2,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: RCColors.sageTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnPressed: {
    backgroundColor: '#D5EAE0',
  },
  scoreCenterTap: {
    minWidth: 46,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  parDefaultBox: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 42,
  },
  parDefaultNum: {
    fontSize: 20,
    fontWeight: '800',
    color: RCColors.inkMuted,
    lineHeight: 22,
    fontVariant: ['tabular-nums'],
  },
  parDefaultSub: {
    fontSize: 9,
    fontWeight: '800',
    color: RCColors.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  netHint: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.creek,
  },
  liveStripCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: RCColors.border,
    gap: 8,
    ...RCShadow.card,
  },
  liveStripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  liveStripTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveStripEmoji: {
    fontSize: 15,
  },
  liveStripTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.ink,
  },
  liveStripLink: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.roosterRed,
  },
  liveGameLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingTop: 7,
    borderTopWidth: 1,
    borderTopColor: RCColors.stone,
  },
  liveGameName: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.ink,
  },
  liveGameStatus: {
    fontSize: 12,
    color: RCColors.inkMuted,
    flex: 1,
    textAlign: 'right',
  },
  navRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  navBtnSecondary: {
    flex: 1,
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    borderWidth: 1,
    borderColor: RCColors.border,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  navBtnDisabled: {
    opacity: 0.45,
  },
  navBtnSecondaryText: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.pine,
  },
  navBtnPrimary: {
    flex: 1.5,
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.md,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...RCShadow.raised,
  },
  navBtnPrimaryText: {
    fontSize: 15,
    fontWeight: '800',
    color: RCColors.white,
  },
});
