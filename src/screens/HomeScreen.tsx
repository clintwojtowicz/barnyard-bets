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
  onOpenPastRound: (round: RoundState) => void;
}

export function HomeScreen({
  activeRound,
  roundHistory,
  onStartNewRound,
  onResumeRound,
  onOpenPastRound,
}: HomeScreenProps) {
  const activeEval = activeRound ? evaluateRound(activeRound) : null;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <RaccoonCrest />

      {/* Active Round Resume Card */}
      {activeRound && activeEval && (
        <View style={styles.activeCard}>
          <View style={styles.activeHeader}>
            <View style={styles.liveBadge}>
              <View style={styles.liveDot} />
              <Text style={styles.liveBadgeText}>ROUND IN PROGRESS</Text>
            </View>
            <Text style={styles.activeDate}>{activeRound.dateLabel}</Text>
          </View>

          <Text style={styles.activeTitle}>
            Hole {activeRound.currentHole} • {activeEval.holesCompletedCount}/18
            Scored
          </Text>
          <Text style={styles.activeMeta}>
            {activeRound.players.map((p) => p.name).join(', ')}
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

          <Pressable
            style={({ pressed }) => [
              styles.resumeButton,
              pressed && styles.buttonPressed,
            ]}
            onPress={onResumeRound}
          >
            <Ionicons name="play" size={18} color={RCColors.cream} />
            <Text style={styles.resumeButtonText}>Continue Round</Text>
          </Pressable>
        </View>
      )}

      {/* Primary New Round CTA */}
      <Pressable
        style={({ pressed }) => [
          styles.newRoundCard,
          pressed && styles.buttonPressed,
        ]}
        onPress={onStartNewRound}
      >
        <View style={styles.newRoundIconWrap}>
          <Ionicons name="add-circle" size={28} color={RCColors.pine} />
        </View>
        <View style={styles.newRoundCopy}>
          <Text style={styles.newRoundTitle}>Start New Round at Raccoon Creek</Text>
          <Text style={styles.newRoundSub}>
            Set up 2–5 players, tees, handicaps & active betting games
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={22} color={RCColors.barnwood} />
      </Pressable>

      {/* Supported Games Showcase */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>House Games Ready</Text>
        <Text style={styles.sectionSub}>
          Run one or stack multiple games on the same scorecard.
        </Text>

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
                <View
                  style={[
                    styles.statusTag,
                    game.rulesConfigured
                      ? styles.statusTagReady
                      : styles.statusTagPending,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusTagText,
                      game.rulesConfigured
                        ? styles.statusTagTextReady
                        : styles.statusTagTextPending,
                    ]}
                  >
                    {game.rulesConfigured ? 'Active' : 'Rules TBD'}
                  </Text>
                </View>
              </View>
              <Text style={styles.gameInfoTagline}>{game.tagline}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Course Snapshot */}
      <View style={styles.courseCard}>
        <View style={styles.courseCardHeader}>
          <Ionicons name="location-outline" size={18} color={RCColors.barnwood} />
          <Text style={styles.courseCardTitle}>
            {RACCOON_CREEK_COURSE.name}
          </Text>
        </View>
        <Text style={styles.courseCardAddress}>
          {RACCOON_CREEK_COURSE.address}
        </Text>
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
                {tee.totalYardage.toLocaleString()} yds
              </Text>
            </View>
          ))}
        </View>
      </View>

      {/* Past Rounds */}
      {roundHistory.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Rounds</Text>
          {roundHistory.slice(0, 5).map((past) => {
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
              <Pressable
                key={past.id}
                style={({ pressed }) => [
                  styles.historyRow,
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
                      ? `${topWinner.name} ${formatMoney(topNet)}`
                      : `${ev.holesCompletedCount}/18 holes`}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={RCColors.inkSubtle}
                  />
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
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
    paddingBottom: 40,
    gap: RCSpacing.lg,
  },
  activeCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: RCSpacing.lg,
    borderWidth: 1.5,
    borderColor: RCColors.fairway,
    ...RCShadow.card,
  },
  activeHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RCColors.sageTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RCRadius.pill,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: RCColors.fairwayLight,
  },
  liveBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.pine,
    letterSpacing: 0.6,
  },
  activeDate: {
    fontSize: 12,
    color: RCColors.inkMuted,
    fontWeight: '600',
  },
  activeTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: RCColors.ink,
  },
  activeMeta: {
    fontSize: 13,
    color: RCColors.inkMuted,
    marginTop: 2,
  },
  activeGamesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
    marginBottom: 14,
  },
  gameChip: {
    backgroundColor: RCColors.stone,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: RCRadius.pill,
  },
  gameChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.barnwood,
  },
  resumeButton: {
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.md,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  resumeButtonText: {
    color: RCColors.cream,
    fontSize: 15,
    fontWeight: '700',
  },
  newRoundCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: RCSpacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: RCColors.border,
    ...RCShadow.card,
  },
  newRoundIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: RCColors.sageTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newRoundCopy: {
    flex: 1,
  },
  newRoundTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: RCColors.ink,
  },
  newRoundSub: {
    fontSize: 13,
    color: RCColors.inkMuted,
    marginTop: 2,
  },
  buttonPressed: {
    opacity: 0.82,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: RCColors.ink,
  },
  sectionSub: {
    fontSize: 13,
    color: RCColors.inkMuted,
    marginTop: -6,
  },
  gamesGrid: {
    gap: 10,
  },
  gameInfoCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  gameInfoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 6,
  },
  gameIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: RCColors.sageTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameInfoTitleWrap: {
    flex: 1,
  },
  gameInfoName: {
    fontSize: 15,
    fontWeight: '700',
    color: RCColors.ink,
  },
  gameInfoPlayers: {
    fontSize: 12,
    color: RCColors.inkMuted,
  },
  statusTag: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: RCRadius.pill,
  },
  statusTagReady: {
    backgroundColor: RCColors.moneyPositiveBg,
  },
  statusTagPending: {
    backgroundColor: RCColors.brassLight,
  },
  statusTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusTagTextReady: {
    color: RCColors.moneyPositive,
  },
  statusTagTextPending: {
    color: RCColors.barnwood,
  },
  gameInfoTagline: {
    fontSize: 13,
    color: RCColors.inkMuted,
    lineHeight: 18,
  },
  courseCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  courseCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  courseCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: RCColors.ink,
  },
  courseCardAddress: {
    fontSize: 12,
    color: RCColors.inkMuted,
    marginTop: 3,
    marginBottom: 12,
  },
  teeStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  teeMini: {
    flex: 1,
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 3,
  },
  teeDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 1,
  },
  teeMiniLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: RCColors.ink,
  },
  teeMiniYds: {
    fontSize: 11,
    color: RCColors.inkMuted,
    fontWeight: '600',
  },
  historyRow: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: RCColors.border,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  historyDate: {
    fontSize: 14,
    fontWeight: '700',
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
    fontWeight: '700',
    color: RCColors.pine,
  },
});
