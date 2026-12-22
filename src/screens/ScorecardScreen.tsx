import React, { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { ScoreBadge } from '../components/ScoreBadge';
import {
  getNineYardage,
  RACCOON_CREEK_COURSE,
} from '../data/raccoonCreekCourse';
import {
  getPlayerNetScore,
  getPlayerRoundTotals,
} from '../engine/handicap';
import {
  formatToPar,
  RCColors,
  RCRadius,
  RCShadow,
  RCSpacing,
} from '../theme/raccoonCreek';
import { CourseHole, RoundState } from '../types/golf';

interface ScorecardScreenProps {
  round: RoundState;
  onJumpToHole: (holeNumber: number) => void;
}

export function ScorecardScreen({
  round,
  onJumpToHole,
}: ScorecardScreenProps) {
  const [mode, setMode] = useState<'gross' | 'net'>('gross');
  const primaryTee = round.players[0]?.tee ?? 'blue';

  const frontHoles = RACCOON_CREEK_COURSE.holes.slice(0, 9);
  const backHoles = RACCOON_CREEK_COURSE.holes.slice(9, 18);

  const renderNineTable = (
    title: string,
    holes: CourseHole[],
    nine: 'front' | 'back'
  ) => {
    const parSum = nine === 'front' ? RACCOON_CREEK_COURSE.parOut : RACCOON_CREEK_COURSE.parIn;
    const yardSum = getNineYardage(primaryTee, nine);

    return (
      <View style={styles.tableCard}>
        <View style={styles.tableCardHeader}>
          <Text style={styles.tableTitle}>{title}</Text>
          <Text style={styles.tableMeta}>
            Par {parSum} • {yardSum.toLocaleString()} yds ({primaryTee.toUpperCase()})
          </Text>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            {/* Hole Header Row */}
            <View style={[styles.row, styles.headerRow]}>
              <View style={styles.nameCell}>
                <Text style={styles.headerNameText}>HOLE</Text>
              </View>
              {holes.map((h) => (
                <Pressable
                  key={h.number}
                  style={styles.numCell}
                  onPress={() => onJumpToHole(h.number)}
                >
                  <Text style={styles.headerNumText}>{h.number}</Text>
                </Pressable>
              ))}
              <View style={styles.totalCell}>
                <Text style={styles.headerNumText}>
                  {nine === 'front' ? 'OUT' : 'IN'}
                </Text>
              </View>
              {nine === 'back' && (
                <View style={styles.totalCell}>
                  <Text style={styles.headerNumText}>TOT</Text>
                </View>
              )}
            </View>

            {/* Yardage Row */}
            <View style={[styles.row, styles.metaRow]}>
              <View style={styles.nameCell}>
                <Text style={styles.metaLabel}>{primaryTee.toUpperCase()}</Text>
              </View>
              {holes.map((h) => (
                <View key={h.number} style={styles.numCell}>
                  <Text style={styles.metaNum}>{h.yardages[primaryTee]}</Text>
                </View>
              ))}
              <View style={styles.totalCell}>
                <Text style={styles.metaNumBold}>{yardSum}</Text>
              </View>
              {nine === 'back' && (
                <View style={styles.totalCell}>
                  <Text style={styles.metaNumBold}>
                    {RACCOON_CREEK_COURSE.tees[primaryTee].totalYardage}
                  </Text>
                </View>
              )}
            </View>

            {/* Par Row */}
            <View style={[styles.row, styles.parRow]}>
              <View style={styles.nameCell}>
                <Text style={styles.parLabel}>PAR</Text>
              </View>
              {holes.map((h) => (
                <View key={h.number} style={styles.numCell}>
                  <Text style={styles.parNum}>{h.par}</Text>
                </View>
              ))}
              <View style={styles.totalCell}>
                <Text style={styles.parNum}>{parSum}</Text>
              </View>
              {nine === 'back' && (
                <View style={styles.totalCell}>
                  <Text style={styles.parNum}>
                    {RACCOON_CREEK_COURSE.parTotal}
                  </Text>
                </View>
              )}
            </View>

            {/* Men's HCP Row */}
            <View style={[styles.row, styles.metaRow]}>
              <View style={styles.nameCell}>
                <Text style={styles.metaLabel}>HCP</Text>
              </View>
              {holes.map((h) => (
                <View key={h.number} style={styles.numCell}>
                  <Text style={styles.metaNum}>{h.handicap}</Text>
                </View>
              ))}
              <View style={styles.totalCell}>
                <Text style={styles.metaNum}>—</Text>
              </View>
              {nine === 'back' && (
                <View style={styles.totalCell}>
                  <Text style={styles.metaNum}>—</Text>
                </View>
              )}
            </View>

            {/* Player Rows */}
            {round.players.map((player) => {
              const totals = getPlayerRoundTotals(round, player);
              const nineTotal =
                mode === 'gross'
                  ? nine === 'front'
                    ? totals.grossOut
                    : totals.grossIn
                  : nine === 'front'
                  ? totals.netOut
                  : totals.netIn;
              const grandTotal =
                mode === 'gross' ? totals.grossTotal : totals.netTotal;

              return (
                <View key={player.id} style={[styles.row, styles.playerRow]}>
                  <View style={styles.nameCell}>
                    <View style={styles.playerNameWrap}>
                      <View
                        style={[
                          styles.dot,
                          { backgroundColor: player.color },
                        ]}
                      />
                      <Text style={styles.playerName} numberOfLines={1}>
                        {player.name}
                      </Text>
                    </View>
                    <Text style={styles.playerHcpSmall}>
                      {totals.holesPlayed > 0
                        ? formatToPar(
                            mode === 'gross'
                              ? totals.grossToPar
                              : totals.netToPar
                          )
                        : `HCP ${player.handicap}`}
                    </Text>
                  </View>

                  {holes.map((h) => {
                    const gross = round.scores[player.id]?.[h.number] ?? null;
                    const displayScore =
                      mode === 'gross'
                        ? gross
                        : getPlayerNetScore(gross, player.handicap, h.number);
                    return (
                      <Pressable
                        key={h.number}
                        style={styles.numCell}
                        onPress={() => onJumpToHole(h.number)}
                      >
                        <ScoreBadge
                          score={displayScore}
                          par={h.par}
                          size="sm"
                        />
                      </Pressable>
                    );
                  })}

                  <View style={styles.totalCell}>
                    <Text style={styles.totalNum}>
                      {nineTotal > 0 ? nineTotal : '–'}
                    </Text>
                  </View>

                  {nine === 'back' && (
                    <View style={styles.totalCell}>
                      <Text style={styles.grandTotalNum}>
                        {grandTotal > 0 ? grandTotal : '–'}
                      </Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topControls}>
        <View>
          <Text style={styles.heading}>Raccoon Creek Scorecard</Text>
          <Text style={styles.sub}>Tap any hole to jump and edit scores</Text>
        </View>
        <View style={styles.toggleWrap}>
          <Pressable
            onPress={() => setMode('gross')}
            style={[
              styles.toggleBtn,
              mode === 'gross' && styles.toggleBtnActive,
            ]}
          >
            <Text
              style={[
                styles.toggleText,
                mode === 'gross' && styles.toggleTextActive,
              ]}
            >
              Gross
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setMode('net')}
            style={[
              styles.toggleBtn,
              mode === 'net' && styles.toggleBtnActive,
            ]}
          >
            <Text
              style={[
                styles.toggleText,
                mode === 'net' && styles.toggleTextActive,
              ]}
            >
              Net
            </Text>
          </Pressable>
        </View>
      </View>

      {renderNineTable('Front Nine (1–9)', frontHoles, 'front')}
      {renderNineTable('Back Nine (10–18)', backHoles, 'back')}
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
    paddingBottom: 32,
    gap: 16,
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  heading: {
    fontSize: 18,
    fontWeight: '800',
    color: RCColors.ink,
  },
  sub: {
    fontSize: 12,
    color: RCColors.inkMuted,
  },
  toggleWrap: {
    flexDirection: 'row',
    backgroundColor: RCColors.stone,
    borderRadius: RCRadius.pill,
    padding: 3,
  },
  toggleBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: RCRadius.pill,
  },
  toggleBtnActive: {
    backgroundColor: RCColors.pine,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  toggleTextActive: {
    color: RCColors.cream,
  },
  tableCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: RCColors.border,
    ...RCShadow.card,
  },
  tableCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: RCColors.sageTint,
    borderBottomWidth: 1,
    borderBottomColor: RCColors.border,
  },
  tableTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.pine,
  },
  tableMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: RCColors.inkMuted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: RCColors.stone,
  },
  headerRow: {
    backgroundColor: RCColors.pine,
    paddingVertical: 8,
  },
  metaRow: {
    backgroundColor: RCColors.parchment,
    paddingVertical: 5,
  },
  parRow: {
    backgroundColor: '#EEF5F0',
    paddingVertical: 6,
  },
  playerRow: {
    backgroundColor: RCColors.cream,
    paddingVertical: 7,
  },
  nameCell: {
    width: 96,
    paddingHorizontal: 10,
  },
  numCell: {
    width: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalCell: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: RCColors.stone,
  },
  headerNameText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.brass,
    letterSpacing: 0.5,
  },
  headerNumText: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.cream,
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  metaNum: {
    fontSize: 11,
    color: RCColors.inkMuted,
    fontWeight: '600',
  },
  metaNumBold: {
    fontSize: 11,
    color: RCColors.ink,
    fontWeight: '700',
  },
  parLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.pine,
  },
  parNum: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.pine,
  },
  playerNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  playerName: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.ink,
    flexShrink: 1,
  },
  playerHcpSmall: {
    fontSize: 10,
    fontWeight: '700',
    color: RCColors.inkMuted,
    marginLeft: 12,
  },
  totalNum: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.ink,
  },
  grandTotalNum: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.pine,
  },
});
