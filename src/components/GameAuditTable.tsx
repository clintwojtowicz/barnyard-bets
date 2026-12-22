import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatMoney, RCColors, RCRadius } from '../theme/raccoonCreek';
import { HoleGameResult, Player } from '../types/golf';

interface GameAuditTableProps {
  players: Player[];
  holeResults: HoleGameResult[];
  title?: string;
}

/**
 * Hole-by-hole money audit matrix for any game (or all games combined).
 * Verifies every scored hole and the overall total sum cleanly to $0.
 */
export function GameAuditTable({
  players,
  holeResults,
  title = 'Hole-by-Hole Money Audit',
}: GameAuditTableProps) {
  if (holeResults.length === 0) {
    return (
      <View style={styles.emptyBox}>
        <Text style={styles.emptyText}>
          No completed holes scored yet for this game.
        </Text>
      </View>
    );
  }

  const columnTotals: Record<string, number> = {};
  for (const p of players) {
    columnTotals[p.id] = 0;
  }

  let allHolesBalanced = true;
  const rowsWithSums = holeResults.map((hr) => {
    let holeSum = 0;
    for (const p of players) {
      const delta = Math.round((hr.moneyDeltaByPlayer[p.id] ?? 0) * 100) / 100;
      holeSum = Math.round((holeSum + delta) * 100) / 100;
      columnTotals[p.id] = Math.round((columnTotals[p.id] + delta) * 100) / 100;
    }
    if (Math.abs(holeSum) > 0.005) {
      allHolesBalanced = false;
    }
    return { hr, holeSum };
  });

  const grandSum =
    Math.round(
      Object.values(columnTotals).reduce((acc, v) => acc + v, 0) * 100
    ) / 100;
  const grandBalanced = allHolesBalanced && Math.abs(grandSum) <= 0.005;

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={styles.title}>{title}</Text>
        <View
          style={[
            styles.verifyPill,
            grandBalanced ? styles.verifyPillOk : styles.verifyPillWarn,
          ]}
        >
          <Ionicons
            name={grandBalanced ? 'checkmark-circle' : 'alert-circle'}
            size={13}
            color={
              grandBalanced ? RCColors.moneyPositive : RCColors.moneyNegative
            }
          />
          <Text
            style={[
              styles.verifyText,
              grandBalanced ? styles.verifyTextOk : styles.verifyTextWarn,
            ]}
          >
            {grandBalanced ? 'All Holes Sum $0' : 'Imbalance Detected'}
          </Text>
        </View>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.table}>
          {/* Header */}
          <View style={[styles.row, styles.headRow]}>
            <View style={styles.holeCell}>
              <Text style={styles.headText}>HOLE</Text>
            </View>
            {players.map((p) => (
              <View key={p.id} style={styles.playerCell}>
                <View style={styles.playerHeadWrap}>
                  <View style={[styles.dot, { backgroundColor: p.color }]} />
                  <Text style={styles.headText} numberOfLines={1}>
                    {p.name.split(' ')[0]}
                  </Text>
                </View>
              </View>
            ))}
            <View style={styles.sumCell}>
              <Text style={styles.headText}>SUM</Text>
            </View>
          </View>

          {/* Per-Hole Rows */}
          {rowsWithSums.map(({ hr, holeSum }, idx) => {
            const balanced = Math.abs(holeSum) <= 0.005;
            return (
              <View
                key={hr.holeNumber}
                style={[styles.row, idx % 2 === 1 && styles.rowAlt]}
              >
                <View style={styles.holeCell}>
                  <Text style={styles.holeNum}>H{hr.holeNumber}</Text>
                </View>

                {players.map((p) => {
                  const val =
                    Math.round((hr.moneyDeltaByPlayer[p.id] ?? 0) * 100) / 100;
                  return (
                    <View key={p.id} style={styles.playerCell}>
                      <Text
                        style={[
                          styles.valText,
                          val > 0 && styles.valPos,
                          val < 0 && styles.valNeg,
                        ]}
                      >
                        {formatMoney(val)}
                      </Text>
                    </View>
                  );
                })}

                <View style={styles.sumCell}>
                  <Text
                    style={[
                      styles.sumText,
                      balanced ? styles.sumOk : styles.sumBad,
                    ]}
                  >
                    {formatMoney(holeSum, false)}
                  </Text>
                </View>
              </View>
            );
          })}

          {/* Total Row */}
          <View style={[styles.row, styles.totalRow]}>
            <View style={styles.holeCell}>
              <Text style={styles.totalLabel}>TOT</Text>
            </View>
            {players.map((p) => {
              const total = columnTotals[p.id] ?? 0;
              return (
                <View key={p.id} style={styles.playerCell}>
                  <Text
                    style={[
                      styles.totalVal,
                      total > 0 && styles.valPos,
                      total < 0 && styles.valNeg,
                    ]}
                  >
                    {formatMoney(total)}
                  </Text>
                </View>
              );
            })}
            <View style={styles.sumCell}>
              <Text
                style={[
                  styles.totalVal,
                  grandBalanced ? styles.sumOk : styles.sumBad,
                ]}
              >
                {formatMoney(grandSum, false)}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Action Breakdown Notes */}
      <View style={styles.notesList}>
        {holeResults.map((hr) => (
          <Text key={hr.holeNumber} style={styles.noteLine}>
            <Text style={styles.noteHole}>H{hr.holeNumber}  </Text>
            {hr.summary}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 10,
    gap: 10,
  },
  emptyBox: {
    marginTop: 8,
    padding: 12,
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
  },
  emptyText: {
    fontSize: 12,
    color: RCColors.inkMuted,
    textAlign: 'center',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  title: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.ink,
    letterSpacing: 0.2,
  },
  verifyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RCRadius.pill,
  },
  verifyPillOk: {
    backgroundColor: RCColors.moneyPositiveBg,
  },
  verifyPillWarn: {
    backgroundColor: RCColors.moneyNegativeBg,
  },
  verifyText: {
    fontSize: 10,
    fontWeight: '800',
  },
  verifyTextOk: {
    color: RCColors.moneyPositive,
  },
  verifyTextWarn: {
    color: RCColors.moneyNegative,
  },
  table: {
    borderRadius: RCRadius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RCColors.cream,
    borderBottomWidth: 1,
    borderBottomColor: RCColors.stone,
    paddingVertical: 8,
  },
  rowAlt: {
    backgroundColor: RCColors.parchment,
  },
  headRow: {
    backgroundColor: RCColors.pine,
    paddingVertical: 9,
    borderBottomWidth: 0,
  },
  totalRow: {
    backgroundColor: RCColors.sageTint,
    borderBottomWidth: 0,
    paddingVertical: 9,
  },
  holeCell: {
    width: 48,
    paddingHorizontal: 10,
  },
  playerCell: {
    width: 72,
    paddingHorizontal: 8,
    alignItems: 'flex-end',
  },
  sumCell: {
    width: 56,
    paddingHorizontal: 10,
    alignItems: 'flex-end',
    borderLeftWidth: 1,
    borderLeftColor: RCColors.border,
  },
  playerHeadWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  headText: {
    fontSize: 10,
    fontWeight: '800',
    color: RCColors.white,
    letterSpacing: 0.4,
  },
  holeNum: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.inkMuted,
  },
  valText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.inkSubtle,
    fontVariant: ['tabular-nums'],
  },
  valPos: {
    color: RCColors.moneyPositive,
  },
  valNeg: {
    color: RCColors.moneyNegative,
  },
  sumText: {
    fontSize: 11,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  sumOk: {
    color: RCColors.pine,
  },
  sumBad: {
    color: RCColors.moneyNegative,
  },
  totalLabel: {
    fontSize: 11,
    fontWeight: '900',
    color: RCColors.pineDark,
  },
  totalVal: {
    fontSize: 12,
    fontWeight: '900',
    color: RCColors.ink,
    fontVariant: ['tabular-nums'],
  },
  notesList: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
    padding: 10,
    gap: 4,
  },
  noteLine: {
    fontSize: 11,
    color: RCColors.inkMuted,
    lineHeight: 16,
  },
  noteHole: {
    fontWeight: '800',
    color: RCColors.pine,
  },
});
