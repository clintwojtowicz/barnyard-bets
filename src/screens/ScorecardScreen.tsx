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
  RCLayout,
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
    const parSum =
      nine === 'front'
        ? RACCOON_CREEK_COURSE.parOut
        : RACCOON_CREEK_COURSE.parIn;
    const yardSum = getNineYardage(primaryTee, nine);

    return (
      <View style={styles.tableCard}>
        <View style={styles.tableCardHeader}>
          <Text style={styles.tableTitle}>{title}</Text>
          <Text style={styles.tableMeta}>
            Par {parSum} • {yardSum.toLocaleString()} yds (
            {primaryTee.toUpperCase()})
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
      contentContainerStyle={styles.scrollOuter}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.content}>
        <View style={styles.topControls}>
          <View>
            <Text style={styles.kicker}>RACCOON CREEK GC</Text>
            <Text style={styles.heading}>The Roosters Scorecard</Text>
            <Text style={styles.sub}>Tap any hole to jump and edit</Text>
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
    paddingBottom: 36,
  },
  content: {
    width: '100%',
    maxWidth: RCLayout.maxContentWidth,
    alignSelf: 'center',
    gap: 16,
  },
  topControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  kicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: RCColors.roosterRed,
  },
  heading: {
    fontSize: 20,
    fontWeight: '900',
    color: RCColors.ink,
    letterSpacing: -0.4,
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
    paddingVertical: 7,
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
    color: RCColors.white,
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
    paddingHorizontal: 16,
    paddingVertical: 11,
    backgroundColor: RCColors.cream,
    borderBottomWidth: 1,
    borderBottomColor: RCColors.border,
  },
  tableTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.ink,
  },
  tableMeta: {
    fontSize: 11,
    fontWeight: '700',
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
    paddingVertical: 9,
    borderBottomWidth: 0,
  },
  metaRow: {
    backgroundColor: RCColors.parchment,
    paddingVertical: 6,
  },
  parRow: {
    backgroundColor: RCColors.sageTint,
    paddingVertical: 7,
  },
  playerRow: {
    backgroundColor: RCColors.cream,
    paddingVertical: 8,
  },
  nameCell: {
    width: 100,
    paddingHorizontal: 12,
  },
  numCell: {
    width: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  totalCell: {
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: RCColors.border,
  },
  headerNameText: {
    fontSize: 10,
    fontWeight: '800',
    color: RCColors.brass,
    letterSpacing: 0.6,
  },
  headerNumText: {
    fontSize: 12,
    fontWeight: '800',
    color: RCColors.white,
    fontVariant: ['tabular-nums'],
  },
  metaLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: RCColors.inkMuted,
  },
  metaNum: {
    fontSize: 11,
    color: RCColors.inkMuted,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  metaNumBold: {
    fontSize: 11,
    color: RCColors.ink,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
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
    fontVariant: ['tabular-nums'],
  },
  playerNameWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  playerName: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.ink,
    flexShrink: 1,
  },
  playerHcpSmall: {
    fontSize: 10,
    fontWeight: '700',
    color: RCColors.inkMuted,
    marginLeft: 14,
  },
  totalNum: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.ink,
    fontVariant: ['tabular-nums'],
  },
  grandTotalNum: {
    fontSize: 14,
    fontWeight: '900',
    color: RCColors.pine,
    fontVariant: ['tabular-nums'],
  },
});
