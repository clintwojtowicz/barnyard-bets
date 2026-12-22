import React, { useMemo, useState } from 'react';
import {
  Alert,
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
  RCRadius,
  RCShadow,
  RCSpacing,
} from '../theme/raccoonCreek';
import { HoleGameResult, RoundEvaluation, RoundState } from '../types/golf';

interface StandingsScreenProps {
  round: RoundState;
  evaluation: RoundEvaluation;
  onFinishRound: () => void;
}

export function StandingsScreen({
  round,
  evaluation,
  onFinishRound,
}: StandingsScreenProps) {
  const [expandedGameIds, setExpandedGameIds] = useState<Record<string, boolean>>({});
  const [showCombinedAudit, setShowCombinedAudit] = useState(false);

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

  const anyPendingRules = evaluation.gameStandings.some(
    (g) => !g.rulesConfigured
  );

  const confirmFinish = () => {
    Alert.alert(
      'Finish & Save Round?',
      'This will save your Raccoon Creek round and final ledger to Round History.',
      [
        { text: 'Keep Playing', style: 'cancel' },
        { text: 'Finish Round', style: 'default', onPress: onFinishRound },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Overall Money Ledger */}
      <View style={styles.ledgerCard}>
        <View style={styles.ledgerHeader}>
          <View>
            <Text style={styles.ledgerKicker}>LIVE ROUND LEDGER</Text>
            <Text style={styles.ledgerTitle}>Overall Money Board</Text>
          </View>
          <View style={styles.thruBadge}>
            <Text style={styles.thruBadgeText}>
              Thru {evaluation.holesCompletedCount}/18
            </Text>
          </View>
        </View>

        <View style={styles.ledgerRows}>
          {sortedPlayers.map((player) => {
            const net = evaluation.totalNetByPlayer[player.id] ?? 0;
            return (
              <View key={player.id} style={styles.ledgerRow}>
                <View style={styles.ledgerPlayerCol}>
                  <View
                    style={[
                      styles.playerDot,
                      { backgroundColor: player.color },
                    ]}
                  />
                  <Text style={styles.ledgerPlayerName}>{player.name}</Text>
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
          <Text style={styles.settleTitle}>WHO OWES WHOM (SETTLE UP)</Text>
          {evaluation.settlements.length === 0 ? (
            <Text style={styles.settleEmpty}>
              {anyPendingRules
                ? 'All even ($0) — payouts will calculate automatically once house rules are configured.'
                : 'Everyone is square ($0 owed).'}
            </Text>
          ) : (
            <View style={styles.transfersList}>
              {evaluation.settlements.map((t, idx) => (
                <View key={idx} style={styles.transferRow}>
                  <Text style={styles.transferText}>
                    <Text style={styles.transferBold}>{t.fromPlayerName}</Text>{' '}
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
        <Text style={styles.sectionTitle}>Game-by-Game Standings</Text>
        <Text style={styles.sectionSub}>
          Live breakdown for every active game in this round
        </Text>
      </View>

      {evaluation.gameStandings.map((standing) => (
        <View key={standing.gameId} style={styles.gameStandingCard}>
          <View style={styles.gameHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.gameTitle}>{standing.title}</Text>
              <Text style={styles.gameSub}>{standing.subtitle}</Text>
            </View>
            <View
              style={[
                styles.rulesChip,
                standing.rulesConfigured
                  ? styles.rulesChipActive
                  : styles.rulesChipPending,
              ]}
            >
              <Text
                style={[
                  styles.rulesChipText,
                  standing.rulesConfigured
                    ? styles.rulesChipTextActive
                    : styles.rulesChipTextPending,
                ]}
              >
                {standing.rulesConfigured ? 'LIVE' : 'RULES TBD'}
              </Text>
            </View>
          </View>

          <Text style={styles.gameHeadline}>{standing.statusHeadline}</Text>

          <View style={styles.gameRows}>
            {standing.rows.map((row) => (
              <View key={row.playerId} style={styles.gameRow}>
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

          {/* Optional Sub-Sections (e.g., Match Play Front/Back/Overall & Presses) */}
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

      {/* Finish Round CTA */}
      <Pressable
        style={({ pressed }) => [
          styles.finishBtn,
          pressed && { opacity: 0.85 },
        ]}
        onPress={confirmFinish}
      >
        <Ionicons name="checkmark-circle-outline" size={20} color={RCColors.cream} />
        <Text style={styles.finishBtnText}>Finish & Save Round</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: RCColors.parchment,
  },
  content: {
    padding: RCSpacing.lg,
    paddingBottom: 36,
    gap: 14,
  },
  ledgerCard: {
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.xl,
    padding: 18,
    gap: 14,
    ...RCShadow.raised,
  },
  ledgerHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  ledgerKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: RCColors.brass,
  },
  ledgerTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: RCColors.cream,
    marginTop: 2,
  },
  thruBadge: {
    backgroundColor: RCColors.pineDark,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
    borderWidth: 1,
    borderColor: 'rgba(197,155,39,0.4)',
  },
  thruBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.brass,
  },
  ledgerRows: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 12,
    gap: 10,
  },
  ledgerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ledgerPlayerCol: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  ledgerPlayerName: {
    fontSize: 15,
    fontWeight: '700',
    color: RCColors.ink,
  },
  moneyPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.parchment,
  },
  moneyPillPos: {
    backgroundColor: RCColors.moneyPositiveBg,
  },
  moneyPillNeg: {
    backgroundColor: RCColors.moneyNegativeBg,
  },
  moneyPillText: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.inkMuted,
  },
  settleBox: {
    backgroundColor: RCColors.pineDark,
    borderRadius: RCRadius.md,
    padding: 12,
    gap: 8,
  },
  settleTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: RCColors.brass,
  },
  settleEmpty: {
    fontSize: 13,
    color: '#D5E5DC',
    lineHeight: 18,
  },
  transfersList: {
    gap: 6,
  },
  transferRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  transferText: {
    fontSize: 13,
    color: RCColors.cream,
  },
  transferBold: {
    fontWeight: '800',
  },
  transferAmount: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.brass,
  },
  combinedAuditWrap: {
    gap: 8,
  },
  combinedAuditToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: RCColors.pineDark,
    borderRadius: RCRadius.md,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: 'rgba(197,155,39,0.35)',
  },
  combinedAuditToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.cream,
  },
  combinedAuditInner: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 10,
  },
  sectionHeader: {
    marginTop: 4,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: RCColors.ink,
  },
  sectionSub: {
    fontSize: 12,
    color: RCColors.inkMuted,
  },
  gameStandingCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: RCColors.border,
    gap: 10,
    ...RCShadow.card,
  },
  gameHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  gameTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: RCColors.ink,
  },
  gameSub: {
    fontSize: 12,
    color: RCColors.inkMuted,
    marginTop: 1,
  },
  rulesChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RCRadius.pill,
  },
  rulesChipActive: {
    backgroundColor: RCColors.moneyPositiveBg,
  },
  rulesChipPending: {
    backgroundColor: RCColors.brassLight,
  },
  rulesChipText: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  rulesChipTextActive: {
    color: RCColors.moneyPositive,
  },
  rulesChipTextPending: {
    color: RCColors.barnwood,
  },
  gameHeadline: {
    fontSize: 13,
    fontWeight: '600',
    color: RCColors.pine,
    backgroundColor: RCColors.sageTint,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: RCRadius.sm,
  },
  gameRows: {
    gap: 6,
  },
  gameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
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
    width: 68,
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.inkMuted,
    textAlign: 'right',
  },
  subSectionsWrap: {
    gap: 8,
  },
  subSectionCard: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
    padding: 10,
    gap: 5,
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
    paddingTop: 4,
    borderTopWidth: 1,
    borderTopColor: RCColors.stone,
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
    minWidth: 66,
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.barnwood,
    textAlign: 'right',
  },
  holeLogSection: {
    marginTop: 2,
  },
  holeLogToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 6,
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
  },
  holeLogToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.pine,
  },
  holeLogList: {
    marginTop: 8,
    gap: 5,
  },
  holeLogRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 3,
  },
  holeLogNum: {
    width: 30,
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.barnwood,
  },
  holeLogSummary: {
    flex: 1,
    fontSize: 12,
    color: RCColors.ink,
    fontWeight: '600',
  },
  finishBtn: {
    marginTop: 6,
    backgroundColor: RCColors.barnwood,
    borderRadius: RCRadius.md,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  finishBtnText: {
    color: RCColors.cream,
    fontSize: 15,
    fontWeight: '800',
  },
});
