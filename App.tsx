import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { RaccoonCrest } from './src/components/RaccoonCrest';
import { evaluateRound } from './src/engine/games/registry';
import { HomeScreen } from './src/screens/HomeScreen';
import { RoundSetupScreen } from './src/screens/RoundSetupScreen';
import { ScorecardScreen } from './src/screens/ScorecardScreen';
import { ScoreHoleScreen } from './src/screens/ScoreHoleScreen';
import { StandingsScreen } from './src/screens/StandingsScreen';
import {
  archiveRound,
  loadActiveRound,
  loadRoundHistory,
  loadSavedPlayers,
  saveActiveRound,
  savePlayersRoster,
  setRoundArchived,
} from './src/storage/roundStorage';
import { RCColors, RCLayout, RCRadius, RCSpacing } from './src/theme/raccoonCreek';
import { Player, RoundState } from './src/types/golf';

type AppView = 'home' | 'setup' | 'round';
type RoundTab = 'score' | 'scorecard' | 'standings';

function RaccoonCreekApp() {
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<AppView>('home');
  const [roundTab, setRoundTab] = useState<RoundTab>('score');
  const [activeRound, setActiveRound] = useState<RoundState | null>(null);
  const [viewingPastRoundId, setViewingPastRoundId] = useState<string | null>(
    null
  );
  const [roundHistory, setRoundHistory] = useState<RoundState[]>([]);
  const [savedPlayers, setSavedPlayers] = useState<Player[]>([]);

  const displayedRound = useMemo(() => {
    if (viewingPastRoundId) {
      return (
        roundHistory.find((r) => r.id === viewingPastRoundId) ?? activeRound
      );
    }
    return activeRound;
  }, [viewingPastRoundId, roundHistory, activeRound]);

  useEffect(() => {
    async function hydrate() {
      const [round, history, roster] = await Promise.all([
        loadActiveRound(),
        loadRoundHistory(),
        loadSavedPlayers(),
      ]);
      setActiveRound(round);
      setRoundHistory(history);
      setSavedPlayers(roster);
      setHydrated(true);
    }
    hydrate();
  }, []);

  const evaluation = useMemo(
    () => (displayedRound ? evaluateRound(displayedRound) : null),
    [displayedRound]
  );

  const persistRound = (nextRound: RoundState) => {
    if (viewingPastRoundId) return;
    setActiveRound(nextRound);
    void saveActiveRound(nextRound);
  };

  const handleStartRound = (newRound: RoundState, roster: Player[]) => {
    setSavedPlayers(roster);
    void savePlayersRoster(roster);
    setViewingPastRoundId(null);
    setActiveRound(newRound);
    void saveActiveRound(newRound);
    setRoundTab('score');
    setView('round');
  };

  const handleSelectHole = (holeNumber: number) => {
    if (!activeRound) return;
    persistRound({
      ...activeRound,
      currentHole: holeNumber,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSetScore = (
    playerId: string,
    holeNumber: number,
    strokes: number | null
  ) => {
    if (!activeRound) return;
    persistRound({
      ...activeRound,
      scores: {
        ...activeRound.scores,
        [playerId]: {
          ...(activeRound.scores[playerId] ?? {}),
          [holeNumber]: strokes,
        },
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleCommitHoleAndAdvance = (
    holeNumber: number,
    defaultPar: number,
    nextHoleNumber: number | null
  ) => {
    if (!activeRound) return;
    const nextScores = { ...activeRound.scores };
    for (const p of activeRound.players) {
      const existing = nextScores[p.id]?.[holeNumber];
      if (existing === null || existing === undefined) {
        nextScores[p.id] = {
          ...(nextScores[p.id] ?? {}),
          [holeNumber]: defaultPar,
        };
      }
    }
    persistRound({
      ...activeRound,
      scores: nextScores,
      currentHole: nextHoleNumber ?? activeRound.currentHole,
      updatedAt: new Date().toISOString(),
    });
    if (nextHoleNumber === null) {
      setRoundTab('standings');
    }
  };

  const handleUpdateHoleEvent = (
    holeNumber: number,
    gameId: string,
    eventData: Record<string, unknown>
  ) => {
    if (!activeRound) return;
    persistRound({
      ...activeRound,
      holeEvents: {
        ...activeRound.holeEvents,
        [holeNumber]: {
          ...(activeRound.holeEvents[holeNumber] ?? {}),
          [gameId]: eventData,
        },
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleFinishRound = async (hideFromHome = false) => {
    if (!activeRound) return;
    const nextHistory = await archiveRound(activeRound, hideFromHome);
    setRoundHistory(nextHistory);
    setActiveRound(null);
    setViewingPastRoundId(null);
    setView('home');
  };

  const handleOpenPastRound = (pastRound: RoundState) => {
    setViewingPastRoundId(pastRound.id);
    setRoundTab('standings');
    setView('round');
  };

  const handleSetPastRoundArchived = async (
    roundId: string,
    archived: boolean
  ) => {
    const nextHistory = await setRoundArchived(roundId, archived);
    setRoundHistory(nextHistory);
    if (archived && viewingPastRoundId === roundId) {
      setViewingPastRoundId(null);
      setView('home');
    }
  };

  if (!hydrated) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <Text style={styles.loadingEmoji}>🐓</Text>
        <ActivityIndicator size="large" color={RCColors.brass} />
        <Text style={styles.loadingText}>Opening Barnyard Bets...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <StatusBar style="light" />

      {view === 'home' && (
        <HomeScreen
          activeRound={activeRound}
          roundHistory={roundHistory}
          onStartNewRound={() => setView('setup')}
          onResumeRound={() => {
            setViewingPastRoundId(null);
            setRoundTab('score');
            setView('round');
          }}
          onArchiveActiveRound={() => {
            void handleFinishRound(true);
          }}
          onOpenPastRound={handleOpenPastRound}
          onArchivePastRound={handleSetPastRoundArchived}
        />
      )}

      {view === 'setup' && (
        <RoundSetupScreen
          savedPlayers={savedPlayers}
          onCancel={() => setView('home')}
          onStartRound={handleStartRound}
        />
      )}

      {view === 'round' && displayedRound && evaluation && (
        <View style={styles.roundContainer}>
          {/* Compact The Roosters Active Round Header */}
          <View style={styles.roundTopBarOuter}>
            <View style={styles.roundTopBar}>
              <Pressable
                style={styles.homeIconBtn}
                onPress={() => {
                  setViewingPastRoundId(null);
                  setView('home');
                }}
                accessibilityLabel="Back to Home"
              >
                <Ionicons name="home-outline" size={20} color={RCColors.white} />
              </Pressable>
              <RaccoonCrest compact />
              <View style={styles.holeChipTop}>
                <View style={styles.holeChipDot} />
                <Text style={styles.holeChipTopText}>
                  {displayedRound.status === 'completed'
                    ? 'Final'
                    : `Hole ${displayedRound.currentHole}`}
                </Text>
              </View>
            </View>
          </View>

          {/* Active Tab Screen */}
          <View style={styles.roundBody}>
            {roundTab === 'score' && (
              <ScoreHoleScreen
                round={displayedRound}
                evaluation={evaluation}
                onSelectHole={handleSelectHole}
                onSetScore={handleSetScore}
                onCommitHoleAndAdvance={handleCommitHoleAndAdvance}
                onUpdateHoleEvent={handleUpdateHoleEvent}
                onOpenStandings={() => setRoundTab('standings')}
              />
            )}
            {roundTab === 'scorecard' && (
              <ScorecardScreen
                round={displayedRound}
                onJumpToHole={(holeNum) => {
                  handleSelectHole(holeNum);
                  setRoundTab('score');
                }}
              />
            )}
            {roundTab === 'standings' && (
              <StandingsScreen
                round={displayedRound}
                evaluation={evaluation}
                onFinishRound={handleFinishRound}
                onToggleArchive={
                  displayedRound.status === 'completed'
                    ? (archived) =>
                        handleSetPastRoundArchived(displayedRound.id, archived)
                    : undefined
                }
              />
            )}
          </View>

          {/* Modern Bottom Tab Bar */}
          <View style={styles.bottomTabsOuter}>
            <View style={styles.bottomTabs}>
              <Pressable
                testID="tab-score"
                style={[
                  styles.tabItem,
                  roundTab === 'score' && styles.tabItemActive,
                ]}
                onPress={() => setRoundTab('score')}
              >
                <Ionicons
                  name={roundTab === 'score' ? 'golf' : 'golf-outline'}
                  size={20}
                  color={
                    roundTab === 'score' ? RCColors.pine : RCColors.inkSubtle
                  }
                />
                <Text
                  style={[
                    styles.tabLabel,
                    roundTab === 'score' && styles.tabLabelActive,
                  ]}
                >
                  Score Hole
                </Text>
              </Pressable>

              <Pressable
                testID="tab-scorecard"
                style={[
                  styles.tabItem,
                  roundTab === 'scorecard' && styles.tabItemActive,
                ]}
                onPress={() => setRoundTab('scorecard')}
              >
                <Ionicons
                  name={roundTab === 'scorecard' ? 'grid' : 'grid-outline'}
                  size={20}
                  color={
                    roundTab === 'scorecard'
                      ? RCColors.pine
                      : RCColors.inkSubtle
                  }
                />
                <Text
                  style={[
                    styles.tabLabel,
                    roundTab === 'scorecard' && styles.tabLabelActive,
                  ]}
                >
                  Scorecard
                </Text>
              </Pressable>

              <Pressable
                testID="tab-standings"
                style={[
                  styles.tabItem,
                  roundTab === 'standings' && styles.tabItemActive,
                ]}
                onPress={() => setRoundTab('standings')}
              >
                <Ionicons
                  name={roundTab === 'standings' ? 'trophy' : 'trophy-outline'}
                  size={20}
                  color={
                    roundTab === 'standings'
                      ? RCColors.pine
                      : RCColors.inkSubtle
                  }
                />
                <Text
                  style={[
                    styles.tabLabel,
                    roundTab === 'standings' && styles.tabLabelActive,
                  ]}
                >
                  The Roost & $
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <RaccoonCreekApp />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: RCColors.pine,
  },
  loadingScreen: {
    flex: 1,
    backgroundColor: RCColors.pine,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingEmoji: {
    fontSize: 40,
  },
  loadingText: {
    color: RCColors.white,
    fontSize: 15,
    fontWeight: '700',
  },
  roundContainer: {
    flex: 1,
    backgroundColor: RCColors.parchment,
  },
  roundTopBarOuter: {
    backgroundColor: RCColors.pine,
    borderBottomWidth: 2,
    borderBottomColor: RCColors.roosterRed,
  },
  roundTopBar: {
    width: '100%',
    maxWidth: RCLayout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: RCSpacing.lg,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  homeIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  holeChipTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RCColors.pineDark,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RCRadius.pill,
    borderWidth: 1,
    borderColor: 'rgba(226,168,30,0.45)',
  },
  holeChipDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: RCColors.roosterRed,
  },
  holeChipTopText: {
    color: RCColors.brass,
    fontSize: 12,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  roundBody: {
    flex: 1,
  },
  bottomTabsOuter: {
    backgroundColor: RCColors.cream,
    borderTopWidth: 1,
    borderTopColor: RCColors.border,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  bottomTabs: {
    width: '100%',
    maxWidth: RCLayout.maxContentWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 7,
    borderRadius: RCRadius.md,
  },
  tabItemActive: {
    backgroundColor: RCColors.sageTint,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.inkSubtle,
  },
  tabLabelActive: {
    color: RCColors.pine,
    fontWeight: '800',
  },
});
