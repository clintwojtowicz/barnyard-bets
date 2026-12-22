import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GameAuditTable } from '../components/GameAuditTable';
import { getRoundHoleOrder } from '../data/raccoonCreekCourse';
import {
  formatMoney,
  RCColors,
  RCLayout,
  RCRadius,
  RCShadow,
  RCSpacing,
} from '../theme/raccoonCreek';
import { HoleGameResult, RoundEvaluation, RoundState } from '../types/golf';

interface StandingsScreenProps {
  round: RoundState;
  evaluation: RoundEvaluation;
  onFinishRound: (hideFromHome?: boolean) => void;
  onToggleArchive?: (archived: boolean) => void;
}

export function StandingsScreen({
  round,
  evaluation,
  onFinishRound,
  onToggleArchive,
}: StandingsScreenProps) {
  const [expandedGameIds, setExpandedGameIds] = useState<
    Record<string, boolean>
  >({});
  const [showCombinedAudit, setShowCombinedAudit] = useState(false);
  const [confirmingFinish, setConfirmingFinish] = useState(false);

  const toggleExpand = (gameId: string) =>
    setExpandedGameIds((prev) => ({ ...prev, [gameId]: !prev[gameId] }));

  // Combined hole-by-hole audit across ALL active games
  const combinedHoleResults = useMemo<HoleGameResult[]>(() => {
    const byHole = new Map<
      number,
      { deltas: Record<string, number>; summaries: string[] }
    >();
    for (const standing of evaluation.gameStandings) {
      for (const hr of standing.holeResults) {
        let entry = byHole.get(hr.holeNumber);
        if (!entry) {
          const empty: Record<string, number> = {};
          for (const p of round.players) empty[p.id] = 0;
          entry = { deltas: empty, summaries: [] };
          byHole.set(hr.holeNumber, entry);
        }
        for (const p of round.players) {
          entry.deltas[p.id] =
            Math.round(
              (entry.deltas[p.id] + (hr.moneyDeltaByPlayer[p.id] ?? 0)) * 100
            ) / 100;
        }
        entry.summaries.push(`${standing.title}: ${hr.summary}`);
      }
    }
    const holeOrder = getRoundHoleOrder(round.startingHole);
    return holeOrder
      .filter((h) => byHole.has(h))
      .map((holeNumber) => {
        const data = byHole.get(holeNumber)!;
        return {
          holeNumber,
          summary: data.summaries.join(' | '),
          moneyDeltaByPlayer: data.deltas,
        };
      });
  }, [evaluation.gameStandings, round.players, round.startingHole]);

  const sortedPlayers = [...round.players].sort(
    (a, b) =>
      (evaluation.totalNetByPlayer[b.id] ?? 0) -
      (evaluation.totalNetByPlayer[a.id] ?? 0)
  );

  const leaderNet =
    sortedPlayers.length > 0
      ? evaluation.totalNetByPlayer[sortedPlayers[0].id] ?? 0
      : 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollOuter}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.content}>
        {/* Overall Money Board — The Roost */}
        <View style={styles.ledgerCard}>
          <View style={styles.ledgerAccentBar} />
          <View style={styles.ledgerHeader}>
            <View>
              <Text style={styles.ledgerKicker}>THE ROOST • LIVE LEDGER</Text>
              <Text style={styles.ledgerTitle}>Who’s Crowing?</Text>
            </View>
            <View style={styles.thruBadge}>
              <Text style={styles.thruBadgeText}>
                Thru {evaluation.holesCompletedCount}/18
              </Text>
            </View>
          </View>

          <View style={styles.ledgerRows}>
            {sortedPlayers.map((player, idx) => {
              const net = evaluation.totalNetByPlayer[player.id] ?? 0;
              const isCockOfTheWalk = idx === 0 && leaderNet > 0;
              return (
                <View
                  key={player.id}
                  testID={`ledger-row-${player.id}`}
                  style={[
                    styles.ledgerRow,
                    idx > 0 && styles.ledgerRowDivider,
                  ]}
                >
                  <View style={styles.ledgerPlayerCol}>
                    <View
                      style={[
                        styles.playerDot,
                        { backgroundColor: player.color },
                      ]}
                    />
                    <Text style={styles.ledgerPlayerName}>{player.name}</Text>
                    {isCockOfTheWalk && (
                      <View style={styles.leaderTag}>
                        <Text style={styles.leaderTagText}>
                          🐓 Cock of the Walk
                        </Text>
                      </View>
                    )}
                  </View>
                  <View
                    style={[
                      styles.moneyPill,
                      net > 0 && styles.moneyPillPos,
                      net < 0 && styles.moneyPillNeg,
                    ]}
                  >
                    <Text
                      style={[
                        styles.moneyPillText,
                        net > 0 && { color: RCColors.moneyPositive },
                        net < 0 && { color: RCColors.moneyNegative },
                      ]}
                    >
                      {formatMoney(net)}
                    </Text>
                  </View>
                </View>
              );
            })}
          </View>

          {/* Simplified Settlement Section */}
          <View style={styles.settleBox}>
            <Text style={styles.settleTitle}>
              SETTLE UP AT THE BARN (WHO OWES WHOM)
            </Text>
            {evaluation.settlements.length === 0 ? (
              <Text style={styles.settleEmpty}>
                Everyone is square ($0 owed).
              </Text>
            ) : (
              <View style={styles.transfersList}>
                {evaluation.settlements.map((t, idx) => (
                  <View key={idx} style={styles.transferRow}>
                    <Text style={styles.transferText}>
                      <Text style={styles.transferBold}>
                        {t.fromPlayerName}
                      </Text>{' '}
                      pays{' '}
                      <Text style={styles.transferBold}>{t.toPlayerName}</Text>
                    </Text>
                    <Text style={styles.transferAmount}>
                      {formatMoney(t.amount, false)}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {/* Combined All-Games Hole-by-Hole Audit */}
          {combinedHoleResults.length > 0 && (
            <View style={styles.combinedAuditWrap}>
              <Pressable
                style={styles.combinedAuditToggle}
                onPress={() => setShowCombinedAudit((v) => !v)}
              >
                <Ionicons
                  name="receipt-outline"
                  size={15}
                  color={RCColors.brass}
                />
                <Text style={styles.combinedAuditToggleText}>
                  {showCombinedAudit
                    ? 'Hide Combined Hole-by-Hole Audit'
                    : `All Games Combined Audit (${combinedHoleResults.length} holes)`}
                </Text>
                <Ionicons
                  name={showCombinedAudit ? 'chevron-up' : 'chevron-down'}
                  size={15}
                  color={RCColors.brass}
                />
              </Pressable>
              {showCombinedAudit && (
                <View style={styles.combinedAuditInner}>
                  <GameAuditTable
                    players={round.players}
                    holeResults={combinedHoleResults}
                    title="All Games Combined Audit"
                  />
                </View>
              )}
            </View>
          )}
        </View>

        {/* Per-Game Live Standings */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionKicker}>GAME BREAKDOWN</Text>
          <Text style={styles.sectionTitle}>Game-by-Game Standings</Text>
        </View>

        {evaluation.gameStandings.map((standing) => (
          <View key={standing.gameId} style={styles.gameStandingCard}>
            <View style={styles.gameHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.gameTitle}>{standing.title}</Text>
                <Text style={styles.gameSub}>{standing.subtitle}</Text>
              </View>
              <View style={styles.rulesChipActive}>
                <View style={styles.liveGreenDot} />
                <Text style={styles.rulesChipTextActive}>LIVE</Text>
              </View>
            </View>

            <Text style={styles.gameHeadline}>{standing.statusHeadline}</Text>

            <View style={styles.gameRows}>
              {standing.rows.map((row, idx) => (
                <View
                  key={row.playerId}
                  style={[
                    styles.gameRow,
                    idx === standing.rows.length - 1 && {
                      borderBottomWidth: 0,
                    },
                  ]}
                >
                  <Text style={styles.gameRowName}>{row.playerName}</Text>
                  <Text style={styles.gameRowStatus}>{row.pointsOrStatus}</Text>
                  <Text
                    style={[
                      styles.gameRowMoney,
                      row.netMoney > 0 && { color: RCColors.moneyPositive },
                      row.netMoney < 0 && { color: RCColors.moneyNegative },
                    ]}
                  >
                    {formatMoney(row.netMoney)}
                  </Text>
                </View>
              ))}
            </View>

            {/* Optional Sub-Sections (Match Play legs / Vegas summary) */}
            {standing.subSections && standing.subSections.length > 0 && (
              <View style={styles.subSectionsWrap}>
                {standing.subSections.map((sec) => (
                  <View key={sec.id} style={styles.subSectionCard}>
                    <Text style={styles.subSectionHeading}>{sec.heading}</Text>
                    {sec.items.map((item, idx) => (
                      <View key={idx} style={styles.subSectionItemRow}>
                        <Text style={styles.subSectionItemLabel}>
                          {item.label}
                        </Text>
                        <Text style={styles.subSectionItemStatus}>
                          {item.status}
                        </Text>
                        {item.detail ? (
                          <Text style={styles.subSectionItemDetail}>
                            {item.detail}
                          </Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ))}
              </View>
            )}

            <View style={styles.holeLogSection}>
              <Pressable
                style={styles.holeLogToggle}
                onPress={() => toggleExpand(standing.gameId)}
              >
                <Ionicons
                  name="calculator-outline"
                  size={15}
                  color={RCColors.pine}
                />
                <Text style={styles.holeLogToggleText}>
                  {expandedGameIds[standing.gameId]
                    ? 'Hide Hole-by-Hole Audit ($)'
                    : `Hole-by-Hole Audit (${standing.holeResults.length} holes)`}
                </Text>
                <Ionicons
                  name={
                    expandedGameIds[standing.gameId]
                      ? 'chevron-up'
                      : 'chevron-down'
                  }
                  size={15}
                  color={RCColors.pine}
                />
              </Pressable>

              {expandedGameIds[standing.gameId] && (
                <GameAuditTable
                  players={round.players.filter((p) =>
                    standing.rows.some((r) => r.playerId === p.id)
                  )}
                  holeResults={standing.holeResults}
                  title={`${standing.title} Audit`}
                />
              )}
            </View>
          </View>
        ))}

        {/* Finish Round (in-progress) OR Archive/Restore (completed) */}
        {round.status === 'completed' && onToggleArchive ? (
          <Pressable
            testID="toggle-archive-completed"
            style={({ pressed }) => [
              styles.archiveCompletedBtn,
              pressed && { opacity: 0.85 },
            ]}
            onPress={() => onToggleArchive(!round.archived)}
          >
            <Ionicons
              name={round.archived ? 'arrow-undo-outline' : 'archive-outline'}
              size={19}
              color={RCColors.pine}
            />
            <Text style={styles.archiveCompletedText}>
              {round.archived
                ? 'Restore Round to Home Screen'
                : 'Archive Round (Hide from Home)'}
            </Text>
          </Pressable>
        ) : confirmingFinish ? (
          <View style={styles.finishConfirmCard}>
            <Text style={styles.finishConfirmTitle}>
              Finish this round?
            </Text>
            <Text style={styles.finishConfirmSub}>
              Save to Recent Rounds on Home, or archive it right away so the
              Home screen stays clear.
            </Text>
            <View style={styles.finishConfirmRow}>
              <Pressable
                testID="finish-save-recent"
                style={styles.finishOptionPrimary}
                onPress={() => {
                  setConfirmingFinish(false);
                  onFinishRound(false);
                }}
              >
                <Text style={styles.finishOptionPrimaryText}>
                  Save to Recent
                </Text>
              </Pressable>
              <Pressable
                testID="finish-and-archive"
                style={styles.finishOptionArchive}
                onPress={() => {
                  setConfirmingFinish(false);
                  onFinishRound(true);
                }}
              >
                <Ionicons
                  name="archive-outline"
                  size={15}
                  color={RCColors.white}
                />
                <Text style={styles.finishOptionArchiveText}>
                  Finish & Archive
                </Text>
              </Pressable>
            </View>
            <Pressable
              style={styles.finishCancelLink}
              onPress={() => setConfirmingFinish(false)}
            >
              <Text style={styles.finishCancelLinkText}>Keep Playing</Text>
            </Pressable>
          </View>
        ) : (
          <Pressable
            testID="finish-round"
            style={({ pressed }) => [
              styles.finishBtn,
              pressed && { opacity: 0.85 },
            ]}
            onPress={() => setConfirmingFinish(true)}
          >
            <Ionicons
              name="checkmark-circle-outline"
              size={20}
              color={RCColors.white}
            />
            <Text style={styles.finishBtnText}>Finish / Archive Round</Text>
          </Pressable>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: RCColors.parchment,
  },
  scrollOuter: {
    padding: RCSpacing.lg,
    paddingBottom: 40,
  },
  content: {
    width: '100%',
    maxWidth: RCLayout.maxContentWidth,
    alignSelf: 'center',
    gap: 16,
  },
  ledgerCard: {
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.xl,
    padding: 20,
    gap: 14,
    overflow: 'hidden',
    ...RCShadow.raised,
  },
  ledgerAccentBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: RCColors.roosterRed,
  },
  ledgerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ledgerKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: RCColors.brass,
  },
  ledgerTitle: {
    fontSize: 24,
    fontWeight: '900',
    color: RCColors.white,
    letterSpacing: -0.5,
    marginTop: 2,
  },
  thruBadge: {
    backgroundColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
  },
  thruBadgeText: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.brass,
    fontVariant: ['tabular-nums'],
  },
  ledgerRows: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    paddingHorizontal: 14,
    paddingVertical: 6,
  },
  ledgerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  ledgerRowDivider: {
    borderTopWidth: 1,
    borderTopColor: RCColors.stone,
  },
  ledgerPlayerCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    flexWrap: 'wrap',
  },
  playerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  ledgerPlayerName: {
    fontSize: 15,
    fontWeight: '800',
    color: RCColors.ink,
  },
  leaderTag: {
    backgroundColor: RCColors.brassLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RCRadius.pill,
  },
  leaderTagText: {
    fontSize: 10,
    fontWeight: '800',
    color: RCColors.eagle,
  },
  moneyPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.stone,
  },
  moneyPillPos: {
    backgroundColor: RCColors.moneyPositiveBg,
  },
  moneyPillNeg: {
    backgroundColor: RCColors.moneyNegativeBg,
  },
  moneyPillText: {
    fontSize: 15,
    fontWeight: '900',
    color: RCColors.inkMuted,
    fontVariant: ['tabular-nums'],
  },
  settleBox: {
    backgroundColor: RCColors.pineDark,
    borderRadius: RCRadius.md,
    padding: 14,
    gap: 8,
  },
  settleTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.9,
    color: RCColors.brass,
  },
  settleEmpty: {
    fontSize: 13,
    color: '#C7DDD3',
    lineHeight: 18,
  },
  transfersList: {
    gap: 7,
  },
  transferRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  transferText: {
    fontSize: 13,
    color: RCColors.white,
  },
  transferBold: {
    fontWeight: '800',
  },
  transferAmount: {
    fontSize: 15,
    fontWeight: '900',
    color: RCColors.brass,
    fontVariant: ['tabular-nums'],
  },
  combinedAuditWrap: {
    gap: 8,
  },
  combinedAuditToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: RCRadius.md,
    paddingVertical: 10,
  },
  combinedAuditToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.white,
  },
  combinedAuditInner: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 12,
  },
  sectionHeader: {
    marginTop: 4,
  },
  sectionKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: RCColors.roosterRed,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: RCColors.ink,
    letterSpacing: -0.3,
  },
  gameStandingCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: RCColors.border,
    gap: 12,
    ...RCShadow.card,
  },
  gameHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  gameTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: RCColors.ink,
  },
  gameSub: {
    fontSize: 12,
    color: RCColors.inkMuted,
    marginTop: 2,
  },
  rulesChipActive: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.moneyPositiveBg,
  },
  liveGreenDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: RCColors.moneyPositive,
  },
  rulesChipTextActive: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
    color: RCColors.moneyPositive,
  },
  gameHeadline: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.pine,
    backgroundColor: RCColors.sageTint,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RCRadius.sm,
  },
  gameRows: {
    gap: 2,
  },
  gameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: RCColors.stone,
  },
  gameRowName: {
    flex: 1.2,
    fontSize: 14,
    fontWeight: '700',
    color: RCColors.ink,
  },
  gameRowStatus: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: RCColors.inkMuted,
    textAlign: 'center',
  },
  gameRowMoney: {
    width: 72,
    fontSize: 14,
    fontWeight: '900',
    color: RCColors.inkMuted,
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  subSectionsWrap: {
    gap: 8,
  },
  subSectionCard: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    padding: 12,
    gap: 6,
  },
  subSectionHeading: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.pineDark,
    marginBottom: 2,
  },
  subSectionItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    paddingTop: 5,
    borderTopWidth: 1,
    borderTopColor: RCColors.border,
  },
  subSectionItemLabel: {
    flex: 1.2,
    fontSize: 11,
    fontWeight: '600',
    color: RCColors.inkMuted,
  },
  subSectionItemStatus: {
    flex: 1,
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.ink,
    textAlign: 'center',
  },
  subSectionItemDetail: {
    minWidth: 72,
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.roosterRed,
    textAlign: 'right',
  },
  holeLogSection: {
    marginTop: 2,
  },
  holeLogToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  holeLogToggleText: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.pine,
  },
  finishBtn: {
    marginTop: 6,
    backgroundColor: RCColors.roosterRed,
    borderRadius: RCRadius.md,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...RCShadow.card,
  },
  finishBtnText: {
    color: RCColors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  archiveCompletedBtn: {
    marginTop: 6,
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    borderWidth: 1.5,
    borderColor: RCColors.pine,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  archiveCompletedText: {
    color: RCColors.pine,
    fontSize: 14,
    fontWeight: '800',
  },
  finishConfirmCard: {
    marginTop: 6,
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 16,
    borderWidth: 1.5,
    borderColor: RCColors.pine,
    gap: 10,
    ...RCShadow.card,
  },
  finishConfirmTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: RCColors.ink,
  },
  finishConfirmSub: {
    fontSize: 12,
    color: RCColors.inkMuted,
    lineHeight: 17,
  },
  finishConfirmRow: {
    flexDirection: 'row',
    gap: 8,
  },
  finishOptionPrimary: {
    flex: 1,
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.md,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  finishOptionPrimaryText: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.white,
  },
  finishOptionArchive: {
    flex: 1.1,
    backgroundColor: RCColors.roosterRed,
    borderRadius: RCRadius.md,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  finishOptionArchiveText: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.white,
  },
  finishCancelLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  finishCancelLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
});
