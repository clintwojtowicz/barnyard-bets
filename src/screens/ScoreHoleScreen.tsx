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
import {
  getHole,
  getRoundHoleOrder,
} from '../data/raccoonCreekCourse';
import {
  getPlayerNetScore,
  getPlayerRoundTotals,
  getStrokesOnHole,
} from '../engine/handicap';
import {
  formatMoney,
  formatToPar,
  RCColors,
  RCRadius,
  RCShadow,
  RCSpacing,
} from '../theme/raccoonCreek';
import { RoundEvaluation, RoundState } from '../types/golf';

interface ScoreHoleScreenProps {
  round: RoundState;
  evaluation: RoundEvaluation;
  onSelectHole: (holeNumber: number) => void;
  onSetScore: (playerId: string, holeNumber: number, strokes: number | null) => void;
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
      (p) => round.scores[p.id]?.[h] !== null && round.scores[p.id]?.[h] !== undefined
    );

  const adjustScore = (playerId: string, delta: number) => {
    const current = round.scores[playerId]?.[holeNumber] ?? null;
    if (current === null) {
      // Par is shown as the default; + goes straight to Bogey, - goes straight to Birdie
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
                      active && { backgroundColor: RCColors.brass },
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
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Official Raccoon Creek Hole Banner */}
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
          {hole.note ? (
            <Text style={styles.holeNote}>{hole.note}</Text>
          ) : null}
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
                      HCP {player.handicap}
                      {totals.holesPlayed > 0
                        ? ` • ${formatToPar(totals.grossToPar)} (${totals.grossTotal})`
                        : ''}
                    </Text>
                    <Text
                      style={[
                        styles.playerMoneyTag,
                        playerNetMoney > 0 && { color: RCColors.moneyPositive },
                        playerNetMoney < 0 && { color: RCColors.moneyNegative },
                      ]}
                    >
                      {formatMoney(playerNetMoney)}
                    </Text>
                  </View>
                </View>

                {/* Stepper Controls */}
                <View style={styles.stepperCol}>
                  <View style={styles.stepperRow}>
                    <Pressable
                      style={({ pressed }) => [
                        styles.stepBtn,
                        pressed && styles.stepBtnPressed,
                      ]}
                      onPress={() => adjustScore(player.id, -1)}
                    >
                      <Ionicons name="remove" size={22} color={RCColors.pine} />
                    </Pressable>

                    <Pressable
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

        {/* Banker Hole Controls (if active) */}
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

        {/* Match Play (Individual & 2v2) Hole Controls */}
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

        {/* 9-Point Hole Panel */}
        {activeNinePointGame && (
          <NinePointHolePanel
            round={round}
            game={activeNinePointGame}
            holeNumber={holeNumber}
          />
        )}

        {/* Pig & Wolf Hole Panel */}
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

        {/* Vegas (2 vs 2) Hole Panel */}
        {activeVegasGame && (
          <VegasHolePanel
            round={round}
            game={activeVegasGame}
            holeNumber={holeNumber}
          />
        )}

        {/* Live Games Snapshot Strip (tap to view full Standings) */}
        <Pressable style={styles.liveStripCard} onPress={onOpenStandings}>
          <View style={styles.liveStripHeader}>
            <View style={styles.liveStripTitleRow}>
              <Ionicons name="stats-chart" size={16} color={RCColors.brass} />
              <Text style={styles.liveStripTitle}>
                Active Games ({evaluation.gameStandings.length})
              </Text>
            </View>
            <Text style={styles.liveStripLink}>View Standings →</Text>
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

        {/* Prev / Next Hole Navigation (follows starting hole play order) */}
        <View style={styles.navRow}>
          <Pressable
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
              name={nextHoleNumber !== null ? 'chevron-forward' : 'cash-outline'}
              size={18}
              color={RCColors.cream}
            />
          </Pressable>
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
    gap: 6,
  },
  holePill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  holePillActive: {
    backgroundColor: RCColors.cream,
    borderWidth: 2,
    borderColor: RCColors.brass,
  },
  holePillDone: {
    backgroundColor: RCColors.fairway,
  },
  holePillNum: {
    fontSize: 13,
    fontWeight: '700',
    color: '#CFE0D7',
  },
  holePillNumActive: {
    color: RCColors.pineDark,
    fontWeight: '800',
  },
  holePillNumDone: {
    color: RCColors.cream,
  },
  holeDoneDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: RCColors.cream,
    position: 'absolute',
    bottom: 4,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: RCSpacing.lg,
    paddingBottom: 28,
    gap: 14,
  },
  holeBanner: {
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.lg,
    padding: 16,
    gap: 8,
    ...RCShadow.card,
  },
  holeBannerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  holeNineTag: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: RCColors.brass,
  },
  holeHeading: {
    fontSize: 28,
    fontWeight: '800',
    color: RCColors.cream,
  },
  holeStatsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  holeStatBox: {
    backgroundColor: RCColors.pineDark,
    borderRadius: RCRadius.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    minWidth: 50,
  },
  holeStatLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#A7C4B5',
    letterSpacing: 0.6,
  },
  holeStatVal: {
    fontSize: 17,
    fontWeight: '800',
    color: RCColors.cream,
  },
  holeNote: {
    fontSize: 12,
    color: '#D5E5DC',
    fontStyle: 'italic',
  },
  playersWrap: {
    gap: 10,
  },
  playerScoreCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 12,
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
    gap: 4,
  },
  playerNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  colorStripe: {
    width: 4,
    height: 18,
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
    backgroundColor: RCColors.barnwood,
  },
  playerSubRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 11,
  },
  playerSubText: {
    fontSize: 12,
    color: RCColors.inkMuted,
    fontWeight: '600',
  },
  playerMoneyTag: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.inkMuted,
  },
  stepperCol: {
    alignItems: 'center',
    gap: 2,
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  stepBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: RCColors.sageTint,
    borderWidth: 1,
    borderColor: '#C5DBC9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBtnPressed: {
    backgroundColor: '#CFE4D4',
  },
  scoreCenterTap: {
    minWidth: 54,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  parDefaultBox: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 44,
  },
  parDefaultNum: {
    fontSize: 18,
    fontWeight: '800',
    color: RCColors.inkMuted,
    lineHeight: 20,
  },
  parDefaultSub: {
    fontSize: 9,
    fontWeight: '700',
    color: RCColors.inkSubtle,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
  netHint: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.creek,
  },
  liveStripCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: RCColors.border,
    gap: 8,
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
  liveStripTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.ink,
  },
  liveStripLink: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.pine,
  },
  liveGameLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    paddingTop: 6,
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
    paddingVertical: 14,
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
    fontWeight: '700',
    color: RCColors.pine,
  },
  navBtnPrimary: {
    flex: 1.4,
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    ...RCShadow.card,
  },
  navBtnPrimaryText: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.cream,
  },
});
