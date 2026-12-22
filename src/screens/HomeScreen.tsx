import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RaccoonCrest } from '../components/RaccoonCrest';
import { RACCOON_CREEK_COURSE } from '../data/raccoonCreekCourse';
import { evaluateRound, GAME_CATALOG } from '../engine/games/registry';
import {
  formatMoney,
  RCColors,
  RCLayout,
  RCRadius,
  RCShadow,
  RCSpacing,
} from '../theme/raccoonCreek';
import { RoundState } from '../types/golf';

interface HomeScreenProps {
  activeRound: RoundState | null;
  roundHistory: RoundState[];
  onStartNewRound: () => void;
  onResumeRound: () => void;
  onArchiveActiveRound: () => void;
  onOpenPastRound: (round: RoundState) => void;
  onArchivePastRound: (roundId: string, archived: boolean) => void;
}

export function HomeScreen({
  activeRound,
  roundHistory,
  onStartNewRound,
  onResumeRound,
  onArchiveActiveRound,
  onOpenPastRound,
  onArchivePastRound,
}: HomeScreenProps) {
  const [showArchived, setShowArchived] = React.useState(false);
  const [confirmArchiveActive, setConfirmArchiveActive] = React.useState(false);
  const activeEval = activeRound ? evaluateRound(activeRound) : null;
  const visibleHistory = roundHistory.filter((r) => !r.archived);
  const archivedHistory = roundHistory.filter((r) => Boolean(r.archived));

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scrollOuter}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.content}>
        <RaccoonCrest />

        {/* Active Round Card */}
        {activeRound && activeEval && (
          <View style={styles.activeCard}>
            <View style={styles.activeHeader}>
              <View
                style={[
                  styles.liveBadge,
                  activeEval.holesCompletedCount === 18 &&
                    styles.completeBadge,
                ]}
              >
                <View
                  style={[
                    styles.liveDot,
                    activeEval.holesCompletedCount === 18 && {
                      backgroundColor: RCColors.moneyPositive,
                    },
                  ]}
                />
                <Text
                  style={[
                    styles.liveBadgeText,
                    activeEval.holesCompletedCount === 18 && {
                      color: RCColors.moneyPositive,
                    },
                  ]}
                >
                  {activeEval.holesCompletedCount === 18
                    ? 'ROUND COMPLETE'
                    : 'ON THE COURSE'}
                </Text>
              </View>
              <Text style={styles.activeDate}>{activeRound.dateLabel}</Text>
            </View>

            <Text style={styles.activeTitle}>
              {activeEval.holesCompletedCount === 18
                ? '18/18 Holes Scored'
                : `Hole ${activeRound.currentHole} • ${activeEval.holesCompletedCount}/18 Scored`}
            </Text>
            <Text style={styles.activeMeta}>
              {activeRound.players.map((p) => p.name).join(' • ')}
            </Text>

            <View style={styles.activeGamesRow}>
              {activeRound.games
                .filter((g) => g.enabled)
                .map((g) => {
                  const meta = GAME_CATALOG.find((c) => c.type === g.type);
                  return (
                    <View key={g.id} style={styles.gameChip}>
                      <Text style={styles.gameChipText}>
                        {meta?.shortName ?? g.type}
                      </Text>
                    </View>
                  );
                })}
            </View>

            {confirmArchiveActive ? (
              <View style={styles.confirmArchiveBox}>
                <Text style={styles.confirmArchiveText}>
                  Archive this round and remove it from the Home screen?
                </Text>
                <View style={styles.confirmArchiveBtns}>
                  <Pressable
                    style={styles.confirmCancelBtn}
                    onPress={() => setConfirmArchiveActive(false)}
                  >
                    <Text style={styles.confirmCancelText}>Cancel</Text>
                  </Pressable>
                  <Pressable
                    testID="confirm-archive-active-round"
                    style={styles.confirmAcceptBtn}
                    onPress={() => {
                      setConfirmArchiveActive(false);
                      onArchiveActiveRound();
                    }}
                  >
                    <Ionicons
                      name="archive-outline"
                      size={15}
                      color={RCColors.white}
                    />
                    <Text style={styles.confirmAcceptText}>Yes, Archive</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={styles.activeActionsRow}>
                <Pressable
                  testID="resume-round"
                  style={({ pressed }) => [
                    styles.resumeButton,
                    pressed && styles.buttonPressed,
                  ]}
                  onPress={onResumeRound}
                >
                  <Ionicons name="play" size={16} color={RCColors.white} />
                  <Text style={styles.resumeButtonText}>
                    {activeEval.holesCompletedCount === 18
                      ? 'Open Round'
                      : 'Continue Round'}
                  </Text>
                </Pressable>

                <Pressable
                  testID="archive-active-round"
                  style={({ pressed }) => [
                    styles.archiveActiveBtn,
                    pressed && styles.buttonPressed,
                  ]}
                  onPress={() => setConfirmArchiveActive(true)}
                >
                  <Ionicons
                    name="archive-outline"
                    size={16}
                    color={RCColors.pine}
                  />
                  <Text style={styles.archiveActiveBtnText}>Archive</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {/* Primary New Round CTA */}
        <Pressable
          testID="start-new-round"
          style={({ pressed }) => [
            styles.newRoundCard,
            pressed && styles.buttonPressed,
          ]}
          onPress={onStartNewRound}
        >
          <View style={styles.newRoundIconWrap}>
            <Ionicons name="add" size={26} color={RCColors.white} />
          </View>
          <View style={styles.newRoundCopy}>
            <Text style={styles.newRoundTitle}>Start a Roosters Round</Text>
            <Text style={styles.newRoundSub}>
              Pick starting hole, 2–5 players & stack your games
            </Text>
          </View>
          <View style={styles.chevronCircle}>
            <Ionicons name="arrow-forward" size={18} color={RCColors.pine} />
          </View>
        </Pressable>

        {/* Supported Games Showcase */}
        <View style={styles.section}>
          <View style={styles.sectionHeadingRow}>
            <View>
              <Text style={styles.sectionKicker}>HOUSE GAMES</Text>
              <Text style={styles.sectionTitle}>Who’s Crowing Today?</Text>
            </View>
            <View style={styles.countPill}>
              <Text style={styles.countPillText}>
                {GAME_CATALOG.length} Ready
              </Text>
            </View>
          </View>

          <View style={styles.gamesGrid}>
            {GAME_CATALOG.map((game) => (
              <View key={game.type} style={styles.gameInfoCard}>
                <View style={styles.gameInfoHeader}>
                  <View style={styles.gameIconBox}>
                    <Ionicons
                      name={game.iconName as keyof typeof Ionicons.glyphMap}
                      size={18}
                      color={RCColors.pine}
                    />
                  </View>
                  <View style={styles.gameInfoTitleWrap}>
                    <Text style={styles.gameInfoName}>{game.name}</Text>
                    <Text style={styles.gameInfoPlayers}>
                      {game.minPlayers === game.maxPlayers
                        ? `${game.minPlayers} players`
                        : `${game.minPlayers}–${game.maxPlayers} players`}
                    </Text>
                  </View>
                  <View style={styles.readyBadge}>
                    <View style={styles.readyDot} />
                    <Text style={styles.readyBadgeText}>Ready</Text>
                  </View>
                </View>
                <Text style={styles.gameInfoTagline}>{game.tagline}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Home Course Snapshot */}
        <View style={styles.courseCard}>
          <View style={styles.courseCardTop}>
            <View style={styles.courseIconBadge}>
              <Ionicons name="location" size={16} color={RCColors.roosterRed} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.courseKicker}>HOME COURSE</Text>
              <Text style={styles.courseCardTitle}>
                {RACCOON_CREEK_COURSE.name}
              </Text>
              <Text style={styles.courseCardAddress}>
                {RACCOON_CREEK_COURSE.address}
              </Text>
            </View>
          </View>
          <View style={styles.teeStrip}>
            {Object.values(RACCOON_CREEK_COURSE.tees).map((tee) => (
              <View key={tee.id} style={styles.teeMini}>
                <View
                  style={[
                    styles.teeDot,
                    {
                      backgroundColor: tee.colorHex,
                      borderColor:
                        tee.id === 'white' ? RCColors.border : tee.colorHex,
                    },
                  ]}
                />
                <Text style={styles.teeMiniLabel}>{tee.id.toUpperCase()}</Text>
                <Text style={styles.teeMiniYds}>
                  {tee.totalYardage.toLocaleString()}
                </Text>
              </View>
            ))}
          </View>
        </View>

        {/* Past Rounds (non-archived) */}
        {visibleHistory.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionKicker}>CLUBHOUSE ARCHIVE</Text>
            <Text style={styles.sectionTitle}>Recent Rounds</Text>
            {visibleHistory.slice(0, 10).map((past) => {
              const ev = evaluateRound(past);
              const topWinner = [...past.players].sort(
                (a, b) =>
                  (ev.totalNetByPlayer[b.id] ?? 0) -
                  (ev.totalNetByPlayer[a.id] ?? 0)
              )[0];
              const topNet = topWinner
                ? ev.totalNetByPlayer[topWinner.id] ?? 0
                : 0;

              return (
                <View key={past.id} style={styles.historyRow}>
                  <Pressable
                    style={({ pressed }) => [
                      styles.historyMainTap,
                      pressed && styles.buttonPressed,
                    ]}
                    onPress={() => onOpenPastRound(past)}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.historyDate}>{past.dateLabel}</Text>
                      <Text style={styles.historyPlayers}>
                        {past.players.map((p) => p.name).join(' • ')}
                      </Text>
                    </View>
                    <View style={styles.historyRight}>
                      <Text style={styles.historyWinner}>
                        {topWinner && Math.abs(topNet) > 0
                          ? `🐓 ${topWinner.name} ${formatMoney(topNet)}`
                          : `${ev.holesCompletedCount}/18 holes`}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={RCColors.inkSubtle}
                      />
                    </View>
                  </Pressable>

                  <Pressable
                    testID={`archive-round-${past.id}`}
                    accessibilityLabel={`Archive round from ${past.dateLabel}`}
                    style={({ pressed }) => [
                      styles.archiveBtn,
                      pressed && styles.buttonPressed,
                    ]}
                    onPress={() => onArchivePastRound(past.id, true)}
                  >
                    <Ionicons
                      name="archive-outline"
                      size={16}
                      color={RCColors.inkMuted}
                    />
                  </Pressable>
                </View>
              );
            })}
          </View>
        )}

        {/* Subtle Collapsed Archived Rounds Drawer */}
        {archivedHistory.length > 0 && (
          <View style={styles.archivedDrawer}>
            <Pressable
              testID="toggle-archived-rounds"
              style={styles.archivedToggleBtn}
              onPress={() => setShowArchived((v) => !v)}
            >
              <Ionicons
                name="archive-outline"
                size={15}
                color={RCColors.inkMuted}
              />
              <Text style={styles.archivedToggleText}>
                {showArchived
                  ? 'Hide Archived Rounds'
                  : `Archived Rounds (${archivedHistory.length})`}
              </Text>
              <Ionicons
                name={showArchived ? 'chevron-up' : 'chevron-down'}
                size={15}
                color={RCColors.inkMuted}
              />
            </Pressable>

            {showArchived && (
              <View style={styles.archivedList}>
                {archivedHistory.map((past) => (
                  <View key={past.id} style={styles.archivedRow}>
                    <Pressable
                      style={{ flex: 1 }}
                      onPress={() => onOpenPastRound(past)}
                    >
                      <Text style={styles.archivedDate}>{past.dateLabel}</Text>
                      <Text style={styles.archivedPlayers}>
                        {past.players.map((p) => p.name).join(' • ')}
                      </Text>
                    </Pressable>
                    <Pressable
                      testID={`restore-round-${past.id}`}
                      style={styles.restoreBtn}
                      onPress={() => onArchivePastRound(past.id, false)}
                    >
                      <Text style={styles.restoreBtnText}>Restore</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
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
    paddingBottom: 44,
  },
  content: {
    width: '100%',
    maxWidth: RCLayout.maxContentWidth,
    alignSelf: 'center',
    gap: 18,
  },
  activeCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 18,
    borderWidth: 1.5,
    borderColor: RCColors.fairwayLight,
    ...RCShadow.card,
  },
  activeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RCColors.roosterRedTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RCRadius.pill,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: RCColors.roosterRed,
  },
  liveBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: RCColors.roosterRed,
    letterSpacing: 0.8,
  },
  activeDate: {
    fontSize: 12,
    color: RCColors.inkMuted,
    fontWeight: '600',
  },
  activeTitle: {
    fontSize: 21,
    fontWeight: '800',
    color: RCColors.ink,
    letterSpacing: -0.3,
  },
  activeMeta: {
    fontSize: 13,
    color: RCColors.inkMuted,
    marginTop: 3,
  },
  activeGamesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
    marginBottom: 16,
  },
  gameChip: {
    backgroundColor: RCColors.sageTint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
  },
  gameChipText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.pine,
  },
  completeBadge: {
    backgroundColor: RCColors.moneyPositiveBg,
  },
  activeActionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  resumeButton: {
    flex: 1.5,
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.md,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  resumeButtonText: {
    color: RCColors.white,
    fontSize: 15,
    fontWeight: '800',
  },
  archiveActiveBtn: {
    flex: 1,
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    borderWidth: 1.5,
    borderColor: RCColors.border,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  archiveActiveBtnText: {
    color: RCColors.pine,
    fontSize: 14,
    fontWeight: '800',
  },
  confirmArchiveBox: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    padding: 12,
    gap: 10,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  confirmArchiveText: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.ink,
  },
  confirmArchiveBtns: {
    flexDirection: 'row',
    gap: 8,
  },
  confirmCancelBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: RCRadius.sm,
    backgroundColor: RCColors.cream,
    borderWidth: 1,
    borderColor: RCColors.border,
    alignItems: 'center',
  },
  confirmCancelText: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  confirmAcceptBtn: {
    flex: 1.3,
    paddingVertical: 10,
    borderRadius: RCRadius.sm,
    backgroundColor: RCColors.roosterRed,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  confirmAcceptText: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.white,
  },
  newRoundCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: RCColors.border,
    ...RCShadow.card,
  },
  newRoundIconWrap: {
    width: 46,
    height: 46,
    borderRadius: 14,
    backgroundColor: RCColors.roosterRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newRoundCopy: {
    flex: 1,
  },
  newRoundTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: RCColors.ink,
    letterSpacing: -0.2,
  },
  newRoundSub: {
    fontSize: 13,
    color: RCColors.inkMuted,
    marginTop: 2,
  },
  chevronCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: RCColors.sageTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonPressed: {
    opacity: 0.84,
  },
  section: {
    gap: 10,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
  },
  sectionKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    color: RCColors.roosterRed,
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '900',
    color: RCColors.ink,
    letterSpacing: -0.4,
  },
  countPill: {
    backgroundColor: RCColors.sageTint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
  },
  countPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.pine,
  },
  gamesGrid: {
    gap: 10,
  },
  gameInfoCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: RCColors.border,
    ...RCShadow.card,
  },
  gameInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    marginBottom: 8,
  },
  gameIconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: RCColors.sageTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameInfoTitleWrap: {
    flex: 1,
  },
  gameInfoName: {
    fontSize: 15,
    fontWeight: '800',
    color: RCColors.ink,
  },
  gameInfoPlayers: {
    fontSize: 12,
    color: RCColors.inkMuted,
    fontWeight: '600',
    marginTop: 1,
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: RCColors.moneyPositiveBg,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RCRadius.pill,
  },
  readyDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: RCColors.moneyPositive,
  },
  readyBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.moneyPositive,
  },
  gameInfoTagline: {
    fontSize: 13,
    color: RCColors.inkMuted,
    lineHeight: 19,
  },
  courseCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: RCColors.border,
    gap: 14,
    ...RCShadow.card,
  },
  courseCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  courseIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: RCColors.roosterRedTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  courseKicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1,
    color: RCColors.inkSubtle,
  },
  courseCardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: RCColors.ink,
  },
  courseCardAddress: {
    fontSize: 12,
    color: RCColors.inkMuted,
    marginTop: 1,
  },
  teeStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 8,
  },
  teeMini: {
    flex: 1,
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.md,
    paddingVertical: 10,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 4,
  },
  teeDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 1,
  },
  teeMiniLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: RCColors.ink,
    letterSpacing: 0.4,
  },
  teeMiniYds: {
    fontSize: 12,
    color: RCColors.inkMuted,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  historyRow: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    paddingVertical: 12,
    paddingLeft: 15,
    paddingRight: 10,
    borderWidth: 1,
    borderColor: RCColors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    ...RCShadow.card,
  },
  historyMainTap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  archiveBtn: {
    width: 34,
    height: 34,
    borderRadius: RCRadius.sm,
    backgroundColor: RCColors.stone,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archivedDrawer: {
    gap: 8,
  },
  archivedToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RCRadius.md,
    backgroundColor: RCColors.stone,
  },
  archivedToggleText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  archivedList: {
    gap: 8,
  },
  archivedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  archivedDate: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  archivedPlayers: {
    fontSize: 11,
    color: RCColors.inkSubtle,
    marginTop: 2,
  },
  restoreBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.sageTint,
  },
  restoreBtnText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.pine,
  },
  historyDate: {
    fontSize: 14,
    fontWeight: '800',
    color: RCColors.ink,
  },
  historyPlayers: {
    fontSize: 12,
    color: RCColors.inkMuted,
    marginTop: 2,
  },
  historyRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  historyWinner: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.pine,
  },
});
