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
} from './src/storage/roundStorage';
import { RCColors, RCSpacing } from './src/theme/raccoonCreek';
import { Player, RoundState } from './src/types/golf';

type AppView = 'home' | 'setup' | 'round';
type RoundTab = 'score' | 'scorecard' | 'standings';

function RaccoonCreekApp() {
  const [hydrated, setHydrated] = useState(false);
  const [view, setView] = useState<AppView>('home');
  const [roundTab, setRoundTab] = useState<RoundTab>('score');
  const [activeRound, setActiveRound] = useState<RoundState | null>(null);
  const [roundHistory, setRoundHistory] = useState<RoundState[]>([]);
  const [savedPlayers, setSavedPlayers] = useState<Player[]>([]);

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
    () => (activeRound ? evaluateRound(activeRound) : null),
    [activeRound]
  );

  const persistRound = (nextRound: RoundState) => {
    setActiveRound(nextRound);
    void saveActiveRound(nextRound);
  };

  const handleStartRound = (newRound: RoundState, roster: Player[]) => {
    setSavedPlayers(roster);
    void savePlayersRoster(roster);
    persistRound(newRound);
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

  const handleFinishRound = async () => {
    if (!activeRound) return;
    const nextHistory = await archiveRound(activeRound);
    setRoundHistory(nextHistory);
    setActiveRound(null);
    setView('home');
  };

  const handleOpenPastRound = (pastRound: RoundState) => {
    setActiveRound(pastRound);
    setRoundTab('standings');
    setView('round');
  };

  if (!hydrated) {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={RCColors.brass} />
        <Text style={styles.loadingText}>Loading Raccoon Creek...</Text>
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
            setRoundTab('score');
            setView('round');
          }}
          onOpenPastRound={handleOpenPastRound}
        />
      )}

      {view === 'setup' && (
        <RoundSetupScreen
          savedPlayers={savedPlayers}
          onCancel={() => setView('home')}
          onStartRound={handleStartRound}
        />
      )}

      {view === 'round' && activeRound && evaluation && (
        <View style={styles.roundContainer}>
          {/* Compact Raccoon Creek Active Round Header */}
          <View style={styles.roundTopBar}>
            <Pressable
              style={styles.homeIconBtn}
              onPress={() => setView('home')}
            >
              <Ionicons name="home-outline" size={20} color={RCColors.cream} />
            </Pressable>
            <RaccoonCrest compact />
            <View style={styles.holeChipTop}>
              <Text style={styles.holeChipTopText}>
                Hole {activeRound.currentHole}
              </Text>
            </View>
          </View>

          {/* Active Tab Screen */}
          <View style={styles.roundBody}>
            {roundTab === 'score' && (
              <ScoreHoleScreen
                round={activeRound}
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
                round={activeRound}
                onJumpToHole={(holeNum) => {
                  handleSelectHole(holeNum);
                  setRoundTab('score');
                }}
              />
            )}
            {roundTab === 'standings' && (
              <StandingsScreen
                round={activeRound}
                evaluation={evaluation}
                onFinishRound={handleFinishRound}
              />
            )}
          </View>

          {/* Bottom Tab Navigation */}
          <View style={styles.bottomTabs}>
            <Pressable
              style={styles.tabItem}
              onPress={() => setRoundTab('score')}
            >
              <Ionicons
                name={roundTab === 'score' ? 'golf' : 'golf-outline'}
                size={22}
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
              style={styles.tabItem}
              onPress={() => setRoundTab('scorecard')}
            >
              <Ionicons
                name={roundTab === 'scorecard' ? 'grid' : 'grid-outline'}
                size={22}
                color={
                  roundTab === 'scorecard' ? RCColors.pine : RCColors.inkSubtle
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
              style={styles.tabItem}
              onPress={() => setRoundTab('standings')}
            >
              <Ionicons
                name={roundTab === 'standings' ? 'cash' : 'cash-outline'}
                size={22}
                color={
                  roundTab === 'standings' ? RCColors.pine : RCColors.inkSubtle
                }
              />
              <Text
                style={[
                  styles.tabLabel,
                  roundTab === 'standings' && styles.tabLabelActive,
                ]}
              >
                Standings & $
              </Text>
            </Pressable>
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
  loadingText: {
    color: RCColors.cream,
    fontSize: 15,
    fontWeight: '700',
  },
  roundContainer: {
    flex: 1,
    backgroundColor: RCColors.parchment,
  },
  roundTopBar: {
    backgroundColor: RCColors.pine,
    paddingHorizontal: RCSpacing.md,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  homeIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: RCColors.pineDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  holeChipTop: {
    backgroundColor: RCColors.pineDark,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(197,155,39,0.45)',
  },
  holeChipTopText: {
    color: RCColors.brass,
    fontSize: 12,
    fontWeight: '800',
  },
  roundBody: {
    flex: 1,
  },
  bottomTabs: {
    flexDirection: 'row',
    backgroundColor: RCColors.cream,
    borderTopWidth: 1,
    borderTopColor: RCColors.border,
    paddingVertical: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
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
