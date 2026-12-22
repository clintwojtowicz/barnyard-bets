import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RACCOON_CREEK_COURSE, TEE_ORDER } from '../data/raccoonCreekCourse';
import {
  createDefaultGameConfig,
  GAME_CATALOG,
  isGameEligibleForPlayerCount,
} from '../engine/games/registry';
import { getPlayerBankerBaseBet } from '../engine/games/banker';
import {
  AutoPressTarget,
  getAllPossiblePairs,
  getMatchPlaySettings,
  makePairKey,
  MatchPlayFormat,
} from '../engine/games/matchPlay';
import {
  getDefaultRotationHoles,
  getPigWolfSettings,
} from '../engine/games/pigAndWolf';
import { getVegasSettings, VegasPayoutMode } from '../engine/games/vegas';
import {
  RCColors,
  RCLayout,
  RCRadius,
  RCShadow,
  RCSpacing,
} from '../theme/raccoonCreek';
import {
  GameConfig,
  GameType,
  Player,
  RoundState,
  ScoresMap,
  TeeColor,
} from '../types/golf';

interface RoundSetupScreenProps {
  savedPlayers: Player[];
  onCancel: () => void;
  onStartRound: (round: RoundState, updatedRoster: Player[]) => void;
}

const DEFAULT_STARTER_PLAYERS: Player[] = [
  {
    id: 'p1',
    name: 'Player 1',
    handicap: 0,
    tee: 'blue',
    color: RCColors.playerPalette[0],
  },
  {
    id: 'p2',
    name: 'Player 2',
    handicap: 0,
    tee: 'blue',
    color: RCColors.playerPalette[1],
  },
  {
    id: 'p3',
    name: 'Player 3',
    handicap: 0,
    tee: 'blue',
    color: RCColors.playerPalette[2],
  },
  {
    id: 'p4',
    name: 'Player 4',
    handicap: 0,
    tee: 'blue',
    color: RCColors.playerPalette[3],
  },
];

export function RoundSetupScreen({
  savedPlayers,
  onCancel,
  onStartRound,
}: RoundSetupScreenProps) {
  const [startingHole, setStartingHole] = useState<number>(1);
  const [showAllStartHoles, setShowAllStartHoles] = useState<boolean>(false);

  const [players, setPlayers] = useState<Player[]>(() =>
    savedPlayers.length >= 2 && savedPlayers.length <= 5
      ? savedPlayers
      : DEFAULT_STARTER_PLAYERS
  );

  const [games, setGames] = useState<GameConfig[]>(() =>
    GAME_CATALOG.map((meta) =>
      createDefaultGameConfig(
        meta.type,
        savedPlayers.length >= 2 ? savedPlayers : DEFAULT_STARTER_PLAYERS,
        meta.type === 'banker'
      )
    )
  );

  // Raw text inputs for decimal-friendly stakes (supports cents like 0.25, .50)
  const [stakeTextByGame, setStakeTextByGame] = useState<
    Record<GameType, string>
  >(() => {
    const map = {} as Record<GameType, string>;
    for (const meta of GAME_CATALOG) {
      map[meta.type] = String(meta.defaultBaseStake);
    }
    return map;
  });

  // Keep game participantIds & 2v2 teams synced whenever player count changes
  useEffect(() => {
    setGames((prev) =>
      prev.map((g) => {
        const eligible = isGameEligibleForPlayerCount(g.type, players.length);
        const participantIds = players.map((p) => p.id);
        let teams = g.teams;
        if (
          (g.type === 'match_play_2v2' || g.type === 'vegas') &&
          players.length === 4
        ) {
          const validExisting =
            teams &&
            teams.teamA.length === 2 &&
            teams.teamB.length === 2 &&
            [...teams.teamA, ...teams.teamB].every((id) =>
              participantIds.includes(id)
            );
          if (!validExisting) {
            teams = {
              teamA: [players[0].id, players[1].id],
              teamB: [players[2].id, players[3].id],
            };
          }
        }
        let nextSettings = g.settings;
        if (g.type === 'pig_and_wolf' && !g.settings?.rotationHolesCustom) {
          nextSettings = {
            ...(g.settings ?? {}),
            rotationHolesBeforeTrailing: getDefaultRotationHoles(players.length),
          };
        }
        return {
          ...g,
          enabled: eligible ? g.enabled : false,
          participantIds,
          teams,
          settings: nextSettings,
        };
      })
    );
  }, [players]);

  const addPlayer = () => {
    if (players.length >= 5) return;
    const nextIdx = players.length;
    const newPlayer: Player = {
      id: `p_${Date.now()}_${nextIdx}`,
      name: `Player ${nextIdx + 1}`,
      handicap: 0,
      tee: players[0]?.tee ?? 'blue',
      color: RCColors.playerPalette[nextIdx % RCColors.playerPalette.length],
    };
    setPlayers((prev) => [...prev, newPlayer]);
  };

  const removePlayer = (id: string) => {
    if (players.length <= 2) return;
    setPlayers((prev) => prev.filter((p) => p.id !== id));
  };

  const updatePlayer = (id: string, patch: Partial<Player>) => {
    setPlayers((prev) =>
      prev.map((p) => (p.id === id ? { ...p, ...patch } : p))
    );
  };

  const toggleGame = (type: GameType) => {
    setGames((prev) =>
      prev.map((g) => (g.type === type ? { ...g, enabled: !g.enabled } : g))
    );
  };

  const updateGameStake = (type: GameType, text: string) => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    // Keep at most one decimal point so typing "0.25" or ".50" is smooth
    const parts = cleaned.split('.');
    const normalized =
      parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
    setStakeTextByGame((prev) => ({ ...prev, [type]: normalized }));

    const parsed = normalized === '' || normalized === '.' ? 0 : parseFloat(normalized);
    setGames((prev) =>
      prev.map((g) =>
        g.type === type
          ? { ...g, baseStake: Number.isNaN(parsed) ? 0 : parsed }
          : g
      )
    );
  };

  const toggleGameHandicaps = (type: GameType) => {
    setGames((prev) =>
      prev.map((g) =>
        g.type === type ? { ...g, useHandicaps: !g.useHandicaps } : g
      )
    );
  };

  const [bankerPlayerBetTexts, setBankerPlayerBetTexts] = useState<
    Record<string, string>
  >({});

  const updateBankerPlayerBaseBet = (playerId: string, text: string) => {
    const cleaned = text.replace(/[^0-9.]/g, '');
    const parts = cleaned.split('.');
    const normalized =
      parts.length > 2 ? `${parts[0]}.${parts.slice(1).join('')}` : cleaned;
    setBankerPlayerBetTexts((prev) => ({ ...prev, [playerId]: normalized }));
    const parsed = parseFloat(normalized);
    if (!Number.isNaN(parsed) && parsed > 0) {
      setGames((prev) =>
        prev.map((g) => {
          if (g.type !== 'banker') return g;
          const existing =
            (g.settings?.playerBaseBets as Record<string, number> | undefined) ??
            {};
          return {
            ...g,
            settings: {
              ...(g.settings ?? {}),
              playerBaseBets: { ...existing, [playerId]: parsed },
            },
          };
        })
      );
    }
  };

  const applyBankerBetToAllPlayers = (amount: number) => {
    updateGameStake('banker', String(amount));
    const nextTexts: Record<string, string> = {};
    const nextMap: Record<string, number> = {};
    for (const p of players) {
      nextTexts[p.id] = String(amount);
      nextMap[p.id] = amount;
    }
    setBankerPlayerBetTexts((prev) => ({ ...prev, ...nextTexts }));
    updateGameSettings('banker', { playerBaseBets: nextMap });
  };
  const updateGameSettings = (
    type: GameType,
    patch: Record<string, unknown>
  ) => {
    setGames((prev) =>
      prev.map((g) =>
        g.type === type
          ? { ...g, settings: { ...(g.settings ?? {}), ...patch } }
          : g
      )
    );
  };

  const toggleCustomMatchPair = (idA: string, idB: string) => {
    setGames((prev) =>
      prev.map((g) => {
        if (g.type !== 'match_play_individual') return g;
        const mp = getMatchPlaySettings(g);
        const key = makePairKey(idA, idB);
        const exists = mp.customPairings.some(
          ([a, b]) => makePairKey(a, b) === key
        );
        const nextPairings: [string, string][] = exists
          ? mp.customPairings.filter(([a, b]) => makePairKey(a, b) !== key)
          : [...mp.customPairings, [idA, idB]];
        return {
          ...g,
          settings: { ...(g.settings ?? {}), customPairings: nextPairings },
        };
      })
    );
  };

  const cycleTeamAssignment = (gameType: GameType, playerId: string) => {
    setGames((prev) =>
      prev.map((g) => {
        if (g.type !== gameType || players.length !== 4 || !g.teams) {
          return g;
        }
        const inA = g.teams.teamA.includes(playerId);
        // Swap this player with the last player of the other team
        const otherTeam = inA ? [...g.teams.teamB] : [...g.teams.teamA];
        const thisTeam = inA ? [...g.teams.teamA] : [...g.teams.teamB];
        const swapPartner = otherTeam[otherTeam.length - 1];
        const nextThis = thisTeam.map((id) =>
          id === playerId ? swapPartner : id
        );
        const nextOther = otherTeam.map((id) =>
          id === swapPartner ? playerId : id
        );
        return {
          ...g,
          teams: inA
            ? { teamA: nextThis, teamB: nextOther }
            : { teamA: nextOther, teamB: nextThis },
        };
      })
    );
  };

  const handleLaunchRound = () => {
    const cleanedPlayers = players.map((p, idx) => ({
      ...p,
      name: p.name.trim() || `Player ${idx + 1}`,
      handicap: Math.max(-10, Math.min(54, Math.round(p.handicap || 0))),
    }));

    const enabledGames = games.filter((g) => g.enabled);
    if (enabledGames.length === 0) {
      Alert.alert(
        'Select at least one game',
        'Turn on one or more games (Banker, Match Play, 9-Point, or Pig & Wolf) to track during your round.'
      );
      return;
    }

    const indivMatch = enabledGames.find(
      (g) => g.type === 'match_play_individual'
    );
    if (indivMatch) {
      const mp = getMatchPlaySettings(indivMatch);
      const validIds = new Set(cleanedPlayers.map((p) => p.id));
      const validPairs = mp.customPairings.filter(
        ([a, b]) => validIds.has(a) && validIds.has(b) && a !== b
      );
      if (mp.individualMode === 'custom' && validPairs.length === 0) {
        Alert.alert(
          'Select Individual Matchups',
          'Pick at least one 1v1 matchup under Match Play (Individual), or switch to Round Robin.'
        );
        return;
      }
    }

    const emptyScores: ScoresMap = {};
    for (const p of cleanedPlayers) {
      emptyScores[p.id] = {};
      for (let h = 1; h <= 18; h += 1) {
        emptyScores[p.id][h] = null;
      }
    }

    const now = new Date();
    const dateLabel = now.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });

    const newRound: RoundState = {
      id: `round_${Date.now()}`,
      courseId: RACCOON_CREEK_COURSE.id,
      createdAt: now.toISOString(),
      updatedAt: now.toISOString(),
      dateLabel,
      players: cleanedPlayers,
      games: games.map((g) => ({
        ...g,
        participantIds: cleanedPlayers.map((p) => p.id),
      })),
      scores: emptyScores,
      holeEvents: {},
      startingHole,
      currentHole: startingHole,
      status: 'in_progress',
    };

    onStartRound(newRound, cleanedPlayers);
  };

  return (
    <View style={styles.container}>
      {/* Top Bar */}
      <View style={styles.topBarOuter}>
        <View style={styles.topBar}>
          <Pressable onPress={onCancel} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={RCColors.white} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.topTitle}>🐓 New Roosters Round</Text>
            <Text style={styles.topSub}>Raccoon Creek GC • Par 72</Text>
          </View>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollOuter}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.scrollContent}>
        {/* Starting Hole Selector (1, 10, or Shotgun) */}
        <View style={styles.startHoleCard}>
          <View style={styles.startHoleHeader}>
            <View>
              <Text style={styles.sectionTitle}>Starting Hole</Text>
              <Text style={styles.sectionSub}>
                {startingHole === 1
                  ? 'Front 9 start (Holes 1–9, then 10–18)'
                  : startingHole === 10
                  ? 'Back 9 start (Holes 10–18, then 1–9)'
                  : `Shotgun start on Hole ${startingHole}`}
              </Text>
            </View>
            <Pressable
              onPress={() => setShowAllStartHoles((v) => !v)}
              style={styles.otherHoleToggle}
            >
              <Text style={styles.otherHoleToggleText}>
                {showAllStartHoles ? 'Hide 1–18' : 'Other Hole'}
              </Text>
            </Pressable>
          </View>

          <View style={styles.startHoleQuickRow}>
            <Pressable
              testID="start-hole-1"
              onPress={() => {
                setStartingHole(1);
                setShowAllStartHoles(false);
              }}
              style={[
                styles.startHoleBtn,
                startingHole === 1 && styles.startHoleBtnActive,
              ]}
            >
              <Ionicons
                name="flag"
                size={15}
                color={startingHole === 1 ? RCColors.brass : RCColors.pine}
              />
              <Text
                style={[
                  styles.startHoleBtnText,
                  startingHole === 1 && styles.startHoleBtnTextActive,
                ]}
              >
                Hole 1 (Front 9)
              </Text>
            </Pressable>

            <Pressable
              testID="start-hole-10"
              onPress={() => {
                setStartingHole(10);
                setShowAllStartHoles(false);
              }}
              style={[
                styles.startHoleBtn,
                startingHole === 10 && styles.startHoleBtnActive,
              ]}
            >
              <Ionicons
                name="flag"
                size={15}
                color={startingHole === 10 ? RCColors.brass : RCColors.pine}
              />
              <Text
                style={[
                  styles.startHoleBtnText,
                  startingHole === 10 && styles.startHoleBtnTextActive,
                ]}
              >
                Hole 10 (Back 9)
              </Text>
            </Pressable>
          </View>

          {showAllStartHoles && (
            <View style={styles.allHolesGrid}>
              {Array.from({ length: 18 }, (_, i) => i + 1).map((h) => {
                const selected = startingHole === h;
                return (
                  <Pressable
                    key={h}
                    onPress={() => setStartingHole(h)}
                    style={[
                      styles.holeNumChip,
                      selected && styles.holeNumChipActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.holeNumChipText,
                        selected && styles.holeNumChipTextActive,
                      ]}
                    >
                      {h}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}
        </View>

        {/* Step 1: Players (2-5) */}
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={styles.sectionTitle}>1. Players ({players.length}/5)</Text>
            <Text style={styles.sectionSub}>
              Enter names, course handicaps, and tees
            </Text>
          </View>
          {players.length < 5 && (
            <Pressable
              testID="add-player"
              style={styles.addPlayerBtn}
              onPress={addPlayer}
            >
              <Ionicons name="person-add-outline" size={16} color={RCColors.white} />
              <Text style={styles.addPlayerText}>Add Player</Text>
            </Pressable>
          )}
        </View>

        <View style={styles.playersList}>
          {players.map((player, index) => (
            <View key={player.id} style={styles.playerCard}>
              <View style={styles.playerRowTop}>
                <View
                  style={[
                    styles.playerDot,
                    { backgroundColor: player.color },
                  ]}
                >
                  <Text style={styles.playerDotText}>{index + 1}</Text>
                </View>

                <TextInput
                  testID={`player-name-input-${index}`}
                  style={styles.nameInput}
                  value={player.name}
                  onChangeText={(text) =>
                    updatePlayer(player.id, { name: text })
                  }
                  placeholder={`Player ${index + 1}`}
                  placeholderTextColor={RCColors.inkSubtle}
                />

                <View style={styles.hcpBox}>
                  <Text style={styles.hcpLabel}>HCP</Text>
                  <TextInput
                    testID={`player-hcp-input-${index}`}
                    style={styles.hcpInput}
                    value={String(player.handicap)}
                    keyboardType="number-pad"
                    onChangeText={(text) => {
                      const num = parseInt(text.replace(/[^0-9-]/g, ''), 10);
                      updatePlayer(player.id, {
                        handicap: Number.isNaN(num) ? 0 : num,
                      });
                    }}
                  />
                </View>

                {players.length > 2 && (
                  <Pressable
                    style={styles.removeBtn}
                    onPress={() => removePlayer(player.id)}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={18}
                      color={RCColors.moneyNegative}
                    />
                  </Pressable>
                )}
              </View>

              {/* Tee selector */}
              <View style={styles.teeRow}>
                <Text style={styles.teeRowLabel}>Tee:</Text>
                {TEE_ORDER.map((teeKey: TeeColor) => {
                  const tee = RACCOON_CREEK_COURSE.tees[teeKey];
                  const selected = player.tee === teeKey;
                  return (
                    <Pressable
                      key={teeKey}
                      onPress={() => updatePlayer(player.id, { tee: teeKey })}
                      style={[
                        styles.teePill,
                        selected && styles.teePillSelected,
                      ]}
                    >
                      <View
                        style={[
                          styles.teeCircle,
                          {
                            backgroundColor: tee.colorHex,
                            borderColor:
                              teeKey === 'white'
                                ? RCColors.inkSubtle
                                : tee.colorHex,
                          },
                        ]}
                      />
                      <Text
                        style={[
                          styles.teePillText,
                          selected && styles.teePillTextSelected,
                        ]}
                      >
                        {teeKey.charAt(0).toUpperCase() + teeKey.slice(1)}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </View>

        {/* Step 2: Select Games */}
        <View style={styles.sectionHeaderRow}>
          <View>
            <Text style={styles.sectionTitle}>2. Choose Games</Text>
            <Text style={styles.sectionSub}>
              Stack any combination eligible for {players.length} players
            </Text>
          </View>
        </View>

        <View style={styles.gamesList}>
          {GAME_CATALOG.map((meta) => {
            const config = games.find((g) => g.type === meta.type)!;
            const eligible = isGameEligibleForPlayerCount(
              meta.type,
              players.length
            );

            return (
              <View
                key={meta.type}
                style={[
                  styles.gameCard,
                  config.enabled && styles.gameCardEnabled,
                  !eligible && styles.gameCardDisabled,
                ]}
              >
                <View style={styles.gameCardHeader}>
                  <View style={styles.gameIconCircle}>
                    <Ionicons
                      name={meta.iconName as keyof typeof Ionicons.glyphMap}
                      size={20}
                      color={eligible ? RCColors.pine : RCColors.inkSubtle}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.gameCardTitle}>{meta.name}</Text>
                    <Text style={styles.gameCardMeta}>
                      {eligible
                        ? meta.tagline
                        : `Requires ${
                            meta.minPlayers === meta.maxPlayers
                              ? `${meta.minPlayers} players`
                              : `${meta.minPlayers}–${meta.maxPlayers} players`
                          } (currently ${players.length})`}
                    </Text>
                  </View>
                  <Switch
                    testID={`game-toggle-${meta.type}`}
                    value={config.enabled}
                    disabled={!eligible}
                    onValueChange={() => toggleGame(meta.type)}
                    trackColor={{
                      false: RCColors.stone,
                      true: RCColors.fairwayLight,
                    }}
                    thumbColor={config.enabled ? RCColors.pine : '#F4F4F5'}
                  />
                </View>

                {config.enabled && (
                  <View style={styles.gameSettingsBox}>
                    {/* Match Play (Individual & 2v2) Custom Setup */}
                    {meta.type === 'match_play_individual' ||
                    meta.type === 'match_play_2v2' ? (
                      (() => {
                        const mp = getMatchPlaySettings(config);
                        const parseDollar = (t: string) => {
                          const c = t.replace(/[^0-9.]/g, '');
                          const n = c === '' ? 0 : parseFloat(c);
                          return Number.isNaN(n) ? 0 : n;
                        };
                        return (
                          <>
                            {/* Format: Nassau (Front/Back/Overall) vs Overall Only */}
                            <View style={styles.settingRow}>
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text style={styles.settingLabel}>
                                  Match Format
                                </Text>
                                <Text style={styles.settingSubLabel}>
                                  {mp.format === 'nassau'
                                    ? 'Front 9, Back 9 & Overall 18 (3 bets)'
                                    : 'Overall 18-hole match (1 bet)'}
                                </Text>
                              </View>
                              <View style={styles.modeToggleWrap}>
                                {(
                                  [
                                    { key: 'nassau', label: 'F / B / 18' },
                                    { key: 'overall_only', label: '18 Only' },
                                  ] as { key: MatchPlayFormat; label: string }[]
                                ).map((opt) => (
                                  <Pressable
                                    key={opt.key}
                                    onPress={() =>
                                      updateGameSettings(meta.type, {
                                        format: opt.key,
                                      })
                                    }
                                    style={[
                                      styles.modePill,
                                      mp.format === opt.key &&
                                        styles.modePillActive,
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.modePillText,
                                        mp.format === opt.key &&
                                          styles.modePillTextActive,
                                      ]}
                                    >
                                      {opt.label}
                                    </Text>
                                  </Pressable>
                                ))}
                              </View>
                            </View>

                            {/* Starting Bets for Each Segment */}
                            <View style={styles.nassauStakesRow}>
                              {mp.format === 'nassau' && (
                                <>
                                  <View style={styles.nassauStakeCol}>
                                    <Text style={styles.nassauStakeLabel}>
                                      Front 9
                                    </Text>
                                    <View style={styles.stakeInputWrap}>
                                      <Text style={styles.dollarSign}>$</Text>
                                      <TextInput
                                        style={styles.stakeInput}
                                        value={String(mp.frontStake)}
                                        keyboardType="decimal-pad"
                                        onChangeText={(t) =>
                                          updateGameSettings(meta.type, {
                                            frontStake: parseDollar(t),
                                          })
                                        }
                                      />
                                    </View>
                                  </View>

                                  <View style={styles.nassauStakeCol}>
                                    <Text style={styles.nassauStakeLabel}>
                                      Back 9
                                    </Text>
                                    <View style={styles.stakeInputWrap}>
                                      <Text style={styles.dollarSign}>$</Text>
                                      <TextInput
                                        style={styles.stakeInput}
                                        value={String(mp.backStake)}
                                        keyboardType="decimal-pad"
                                        onChangeText={(t) =>
                                          updateGameSettings(meta.type, {
                                            backStake: parseDollar(t),
                                          })
                                        }
                                      />
                                    </View>
                                  </View>
                                </>
                              )}

                              <View style={styles.nassauStakeCol}>
                                <Text style={styles.nassauStakeLabel}>
                                  Overall 18
                                  {meta.type === 'match_play_2v2'
                                    ? ' (/player)'
                                    : ''}
                                </Text>
                                <View style={styles.stakeInputWrap}>
                                  <Text style={styles.dollarSign}>$</Text>
                                  <TextInput
                                    style={styles.stakeInput}
                                    value={String(mp.overallStake)}
                                    keyboardType="decimal-pad"
                                    onChangeText={(t) =>
                                      updateGameSettings(meta.type, {
                                        overallStake: parseDollar(t),
                                      })
                                    }
                                  />
                                </View>
                              </View>
                            </View>

                            {/* Auto Press (2 Down) + Target */}
                            <View style={styles.settingRow}>
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text style={styles.settingLabel}>
                                  Auto-Press at 2 Down
                                </Text>
                                <Text style={styles.settingSubLabel}>
                                  Manual presses can also be added on any hole
                                </Text>
                              </View>
                              <Switch
                                value={mp.autoPressEnabled}
                                onValueChange={(val) =>
                                  updateGameSettings(meta.type, {
                                    autoPressEnabled: val,
                                  })
                                }
                                trackColor={{
                                  false: RCColors.stone,
                                  true: RCColors.fairwayLight,
                                }}
                                thumbColor={
                                  mp.autoPressEnabled
                                    ? RCColors.pine
                                    : '#F4F4F5'
                                }
                              />
                            </View>

                            {mp.autoPressEnabled && (
                              <View style={styles.settingRow}>
                                <Text style={styles.settingLabel}>
                                  Auto-Press Applies To
                                </Text>
                                <View style={styles.modeToggleWrap}>
                                  {(
                                    (mp.format === 'nassau'
                                      ? [
                                          { key: 'nine', label: '9-Hole' },
                                          { key: 'overall', label: 'Overall' },
                                          { key: 'both', label: 'Both' },
                                        ]
                                      : [
                                          { key: 'overall', label: 'Overall' },
                                        ]) as {
                                      key: AutoPressTarget;
                                      label: string;
                                    }[]
                                  ).map((opt) => (
                                    <Pressable
                                      key={opt.key}
                                      onPress={() =>
                                        updateGameSettings(meta.type, {
                                          autoPressTarget: opt.key,
                                        })
                                      }
                                      style={[
                                        styles.modePill,
                                        mp.autoPressTarget === opt.key &&
                                          styles.modePillActive,
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.modePillText,
                                          mp.autoPressTarget === opt.key &&
                                            styles.modePillTextActive,
                                        ]}
                                      >
                                        {opt.label}
                                      </Text>
                                    </Pressable>
                                  ))}
                                </View>
                              </View>
                            )}

                            {/* Individual Matchups: Round Robin vs Custom */}
                            {meta.type === 'match_play_individual' &&
                              players.length >= 3 && (
                                <View style={styles.pairingsBox}>
                                  <View style={styles.settingRow}>
                                    <Text style={styles.settingLabel}>
                                      Matchups
                                    </Text>
                                    <View style={styles.modeToggleWrap}>
                                      <Pressable
                                        onPress={() =>
                                          updateGameSettings(meta.type, {
                                            individualMode: 'round_robin',
                                          })
                                        }
                                        style={[
                                          styles.modePill,
                                          mp.individualMode === 'round_robin' &&
                                            styles.modePillActive,
                                        ]}
                                      >
                                        <Text
                                          style={[
                                            styles.modePillText,
                                            mp.individualMode ===
                                              'round_robin' &&
                                              styles.modePillTextActive,
                                          ]}
                                        >
                                          Round Robin
                                        </Text>
                                      </Pressable>
                                      <Pressable
                                        onPress={() =>
                                          updateGameSettings(meta.type, {
                                            individualMode: 'custom',
                                          })
                                        }
                                        style={[
                                          styles.modePill,
                                          mp.individualMode === 'custom' &&
                                            styles.modePillActive,
                                        ]}
                                      >
                                        <Text
                                          style={[
                                            styles.modePillText,
                                            mp.individualMode === 'custom' &&
                                              styles.modePillTextActive,
                                          ]}
                                        >
                                          Pick Matches
                                        </Text>
                                      </Pressable>
                                    </View>
                                  </View>

                                  {mp.individualMode === 'custom' && (
                                    <View style={styles.customPairsGrid}>
                                      {getAllPossiblePairs(players).map(
                                        ([pA, pB]) => {
                                          const key = makePairKey(pA.id, pB.id);
                                          const selected =
                                            mp.customPairings.some(
                                              ([a, b]) =>
                                                makePairKey(a, b) === key
                                            );
                                          return (
                                            <Pressable
                                              key={key}
                                              onPress={() =>
                                                toggleCustomMatchPair(
                                                  pA.id,
                                                  pB.id
                                                )
                                              }
                                              style={[
                                                styles.pairChip,
                                                selected &&
                                                  styles.pairChipSelected,
                                              ]}
                                            >
                                              <Ionicons
                                                name={
                                                  selected
                                                    ? 'checkbox'
                                                    : 'square-outline'
                                                }
                                                size={15}
                                                color={
                                                  selected
                                                    ? RCColors.brass
                                                    : RCColors.inkMuted
                                                }
                                              />
                                              <Text
                                                style={[
                                                  styles.pairChipText,
                                                  selected &&
                                                    styles.pairChipTextSelected,
                                                ]}
                                              >
                                                {pA.name.split(' ')[0]} vs{' '}
                                                {pB.name.split(' ')[0]}
                                              </Text>
                                            </Pressable>
                                          );
                                        }
                                      )}
                                    </View>
                                  )}
                                </View>
                              )}

                            {/* 2v2 Tiebreaker Option */}
                            {meta.type === 'match_play_2v2' && (
                              <View style={styles.settingRow}>
                                <View style={{ flex: 1, paddingRight: 8 }}>
                                  <Text style={styles.settingLabel}>
                                    Count 2nd Ball on Ties
                                  </Text>
                                  <Text style={styles.settingSubLabel}>
                                    If best balls tie, lower 2nd score wins the
                                    hole
                                  </Text>
                                </View>
                                <Switch
                                  value={mp.breakTiesWithSecondBall}
                                  onValueChange={(val) =>
                                    updateGameSettings(meta.type, {
                                      breakTiesWithSecondBall: val,
                                    })
                                  }
                                  trackColor={{
                                    false: RCColors.stone,
                                    true: RCColors.fairwayLight,
                                  }}
                                  thumbColor={
                                    mp.breakTiesWithSecondBall
                                      ? RCColors.pine
                                      : '#F4F4F5'
                                  }
                                />
                              </View>
                            )}
                          </>
                        );
                      })()
                    ) : (
                      /* Non-Match-Play Default Stake Control */
                      <View style={styles.settingRow}>
                        <View style={{ flex: 1, paddingRight: 8 }}>
                          <Text style={styles.settingLabel}>
                            {meta.stakeLabel}
                          </Text>
                          {meta.type === 'banker' && (
                            <Text style={styles.settingSubLabel}>
                              Quick-set all players (or customize each player
                              below)
                            </Text>
                          )}
                          {meta.type === 'nine_point' && (
                            <Text style={styles.settingSubLabel}>
                              Enter dollars or cents (e.g. 0.25, 0.50, 1)
                            </Text>
                          )}
                          {meta.type === 'pig_and_wolf' && (
                            <Text style={styles.settingSubLabel}>
                              Overridable per hole or as new default going
                              forward
                            </Text>
                          )}
                          {meta.type === 'vegas' && (
                            <Text style={styles.settingSubLabel}>
                              Enter dollars or cents per point (e.g. 0.25, 0.50,
                              1)
                            </Text>
                          )}
                        </View>
                        <View style={styles.stakeControlsRow}>
                          {meta.type === 'banker' &&
                            [1, 2, 3].map((preset) => {
                              const active = config.baseStake === preset;
                              return (
                                <Pressable
                                  key={preset}
                                  onPress={() =>
                                    applyBankerBetToAllPlayers(preset)
                                  }
                                  style={[
                                    styles.stakePresetPill,
                                    active && styles.stakePresetPillActive,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.stakePresetText,
                                      active && styles.stakePresetTextActive,
                                    ]}
                                  >
                                    ${preset}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          {(meta.type === 'nine_point' ||
                            meta.type === 'vegas') &&
                            [
                              { val: 0.25, label: '25¢' },
                              { val: 0.5, label: '50¢' },
                              { val: 1, label: '$1' },
                            ].map((preset) => {
                              const active =
                                Math.abs(config.baseStake - preset.val) < 0.001;
                              return (
                                <Pressable
                                  key={preset.label}
                                  onPress={() =>
                                    updateGameStake(
                                      meta.type,
                                      String(preset.val)
                                    )
                                  }
                                  style={[
                                    styles.stakePresetPill,
                                    active && styles.stakePresetPillActive,
                                  ]}
                                >
                                  <Text
                                    style={[
                                      styles.stakePresetText,
                                      active && styles.stakePresetTextActive,
                                    ]}
                                  >
                                    {preset.label}
                                  </Text>
                                </Pressable>
                              );
                            })}
                          <View style={styles.stakeInputWrap}>
                            <Text style={styles.dollarSign}>$</Text>
                            <TextInput
                              style={styles.stakeInput}
                              value={
                                stakeTextByGame[meta.type] ??
                                String(config.baseStake)
                              }
                              keyboardType="decimal-pad"
                              onChangeText={(t) => updateGameStake(meta.type, t)}
                              placeholder="0.50"
                              placeholderTextColor={RCColors.inkSubtle}
                            />
                          </View>
                        </View>
                      </View>
                    )}

                    {/* Per-Player Starting Base Bets for Banker */}
                    {meta.type === 'banker' && (
                      <View style={styles.bankerPerPlayerBox}>
                        <Text style={styles.bankerPerPlayerHeading}>
                          Base Bet Per Player (each can also change per hole)
                        </Text>
                        {players.map((p) => {
                          const pBet = getPlayerBankerBaseBet(config, p.id);
                          return (
                            <View key={p.id} style={styles.bankerPlayerRow}>
                              <View style={styles.bankerPlayerIdentity}>
                                <View
                                  style={[
                                    styles.bankerPlayerDot,
                                    { backgroundColor: p.color },
                                  ]}
                                />
                                <Text
                                  style={styles.bankerPlayerName}
                                  numberOfLines={1}
                                >
                                  {p.name || 'Player'}
                                </Text>
                              </View>
                              <View style={styles.stakeControlsRow}>
                                {[1, 2, 3].map((preset) => {
                                  const active =
                                    Math.abs(pBet - preset) < 0.001;
                                  return (
                                    <Pressable
                                      key={preset}
                                      onPress={() =>
                                        updateBankerPlayerBaseBet(
                                          p.id,
                                          String(preset)
                                        )
                                      }
                                      style={[
                                        styles.stakePresetPill,
                                        active && styles.stakePresetPillActive,
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.stakePresetText,
                                          active &&
                                            styles.stakePresetTextActive,
                                        ]}
                                      >
                                        ${preset}
                                      </Text>
                                    </Pressable>
                                  );
                                })}
                                <View style={styles.stakeInputWrap}>
                                  <Text style={styles.dollarSign}>$</Text>
                                  <TextInput
                                    style={styles.stakeInput}
                                    value={
                                      bankerPlayerBetTexts[p.id] ?? String(pBet)
                                    }
                                    keyboardType="decimal-pad"
                                    onChangeText={(t) =>
                                      updateBankerPlayerBaseBet(p.id, t)
                                    }
                                  />
                                </View>
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    )}

                    {/* Pig & Wolf Trailing-Player Rotation Threshold */}
                    {meta.type === 'pig_and_wolf' &&
                      (() => {
                        const pw = getPigWolfSettings(config, players.length);
                        const rot = pw.rotationHolesBeforeTrailing;
                        return (
                          <View style={styles.settingRow}>
                            <View style={{ flex: 1, paddingRight: 8 }}>
                              <Text style={styles.settingLabel}>
                                Rotation Holes Before Trailing Wolf
                              </Text>
                              <Text style={styles.settingSubLabel}>
                                {rot < 18
                                  ? `Holes 1–${rot} rotation • Holes ${
                                      rot + 1
                                    }–18 trailing player is Wolf`
                                  : 'Equal rotation for all 18 holes'}
                              </Text>
                            </View>
                            <View style={styles.rotStepperRow}>
                              <Pressable
                                style={styles.rotStepBtn}
                                onPress={() =>
                                  updateGameSettings('pig_and_wolf', {
                                    rotationHolesBeforeTrailing: Math.max(
                                      0,
                                      rot - 1
                                    ),
                                    rotationHolesCustom: true,
                                  })
                                }
                              >
                                <Ionicons
                                  name="remove"
                                  size={16}
                                  color={RCColors.pine}
                                />
                              </Pressable>
                              <Text style={styles.rotStepVal}>{rot}</Text>
                              <Pressable
                                style={styles.rotStepBtn}
                                onPress={() =>
                                  updateGameSettings('pig_and_wolf', {
                                    rotationHolesBeforeTrailing: Math.min(
                                      18,
                                      rot + 1
                                    ),
                                    rotationHolesCustom: true,
                                  })
                                }
                              >
                                <Ionicons
                                  name="add"
                                  size={16}
                                  color={RCColors.pine}
                                />
                              </Pressable>
                            </View>
                          </View>
                        );
                      })()}

                    {/* Vegas (2 vs 2) Payout Split & Double-Birdie Bonus */}
                    {meta.type === 'vegas' &&
                      (() => {
                        const vs = getVegasSettings(config);
                        return (
                          <>
                            <View style={styles.settingRow}>
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text style={styles.settingLabel}>
                                  Payout Structure
                                </Text>
                                <Text style={styles.settingSubLabel}>
                                  {vs.payoutMode === 'per_player'
                                    ? 'Each player pays/wins full point diff × value'
                                    : 'Team total is split 50/50 between partners'}
                                </Text>
                              </View>
                              <View style={styles.modeToggleWrap}>
                                {(
                                  [
                                    { key: 'per_player', label: 'Per Player' },
                                    { key: 'per_team', label: 'Split Team' },
                                  ] as {
                                    key: VegasPayoutMode;
                                    label: string;
                                  }[]
                                ).map((opt) => (
                                  <Pressable
                                    key={opt.key}
                                    onPress={() =>
                                      updateGameSettings('vegas', {
                                        payoutMode: opt.key,
                                      })
                                    }
                                    style={[
                                      styles.modePill,
                                      vs.payoutMode === opt.key &&
                                        styles.modePillActive,
                                    ]}
                                  >
                                    <Text
                                      style={[
                                        styles.modePillText,
                                        vs.payoutMode === opt.key &&
                                          styles.modePillTextActive,
                                      ]}
                                    >
                                      {opt.label}
                                    </Text>
                                  </Pressable>
                                ))}
                              </View>
                            </View>

                            <View style={styles.settingRow}>
                              <View style={{ flex: 1, paddingRight: 8 }}>
                                <Text style={styles.settingLabel}>
                                  2 Birdies (or Eagle) = Flip + 10
                                </Text>
                                <Text style={styles.settingSubLabel}>
                                  Adds +10 to opponent’s flipped number
                                </Text>
                              </View>
                              <Switch
                                value={vs.doubleBirdieBonusTen}
                                onValueChange={(val) =>
                                  updateGameSettings('vegas', {
                                    doubleBirdieBonusTen: val,
                                  })
                                }
                                trackColor={{
                                  false: RCColors.stone,
                                  true: RCColors.fairwayLight,
                                }}
                                thumbColor={
                                  vs.doubleBirdieBonusTen
                                    ? RCColors.pine
                                    : '#F4F4F5'
                                }
                              />
                            </View>
                          </>
                        );
                      })()}

                    <View style={styles.settingRow}>
                      <View>
                        <Text style={styles.settingLabel}>Scoring Mode</Text>
                        <Text style={styles.settingSubLabel}>
                          {config.useHandicaps
                            ? 'Net (using handicap strokes)'
                            : 'Gross only (default)'}
                        </Text>
                      </View>
                      <View style={styles.modeToggleWrap}>
                        <Pressable
                          onPress={() => {
                            if (config.useHandicaps) {
                              toggleGameHandicaps(meta.type);
                            }
                          }}
                          style={[
                            styles.modePill,
                            !config.useHandicaps && styles.modePillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.modePillText,
                              !config.useHandicaps && styles.modePillTextActive,
                            ]}
                          >
                            Gross
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={() => {
                            if (!config.useHandicaps) {
                              toggleGameHandicaps(meta.type);
                            }
                          }}
                          style={[
                            styles.modePill,
                            config.useHandicaps && styles.modePillActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.modePillText,
                              config.useHandicaps && styles.modePillTextActive,
                            ]}
                          >
                            Net
                          </Text>
                        </Pressable>
                      </View>
                    </View>

                    {/* 2v2 Team Pairing Selector (Match Play 2v2 & Vegas) */}
                    {(meta.type === 'match_play_2v2' ||
                      meta.type === 'vegas') &&
                      config.teams &&
                      players.length === 4 && (
                        <View style={styles.teamsBox}>
                          <Text style={styles.teamsHint}>
                            Fixed teams for all 18 holes — tap a player to swap:
                          </Text>
                          <View style={styles.teamsRow}>
                            <View style={styles.teamCol}>
                              <Text style={styles.teamLabel}>TEAM A</Text>
                              {config.teams.teamA.map((pid) => {
                                const pl = players.find((p) => p.id === pid);
                                if (!pl) return null;
                                return (
                                  <Pressable
                                    key={pid}
                                    style={styles.teamPlayerPill}
                                    onPress={() =>
                                      cycleTeamAssignment(meta.type, pid)
                                    }
                                  >
                                    <Text style={styles.teamPlayerText}>
                                      {pl.name}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                            <View style={styles.vsBadge}>
                              <Text style={styles.vsText}>VS</Text>
                            </View>
                            <View style={styles.teamCol}>
                              <Text style={styles.teamLabel}>TEAM B</Text>
                              {config.teams.teamB.map((pid) => {
                                const pl = players.find((p) => p.id === pid);
                                if (!pl) return null;
                                return (
                                  <Pressable
                                    key={pid}
                                    style={styles.teamPlayerPill}
                                    onPress={() =>
                                      cycleTeamAssignment(meta.type, pid)
                                    }
                                  >
                                    <Text style={styles.teamPlayerText}>
                                      {pl.name}
                                    </Text>
                                  </Pressable>
                                );
                              })}
                            </View>
                          </View>
                        </View>
                      )}
                  </View>
                )}
              </View>
            );
          })}
        </View>
        </View>
      </ScrollView>

      {/* Bottom Launch Bar */}
      <View style={styles.footerBarOuter}>
        <View style={styles.footerBar}>
          <Pressable
            testID="tee-off"
            style={({ pressed }) => [
              styles.launchBtn,
              pressed && { opacity: 0.85 },
            ]}
            onPress={handleLaunchRound}
          >
            <Ionicons name="golf" size={20} color={RCColors.brass} />
            <Text style={styles.launchBtnText}>
              Tee Off on Hole {startingHole}
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: RCColors.parchment,
  },
  topBarOuter: {
    backgroundColor: RCColors.pine,
    borderBottomWidth: 2,
    borderBottomColor: RCColors.roosterRed,
  },
  topBar: {
    width: '100%',
    maxWidth: RCLayout.maxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: RCSpacing.lg,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 18,
    fontWeight: '900',
    color: RCColors.white,
    letterSpacing: -0.2,
  },
  topSub: {
    fontSize: 12,
    color: '#BBD2C7',
    fontWeight: '600',
  },
  scroll: {
    flex: 1,
  },
  scrollOuter: {
    padding: RCSpacing.lg,
    paddingBottom: 32,
  },
  scrollContent: {
    width: '100%',
    maxWidth: RCLayout.maxContentWidth,
    alignSelf: 'center',
    gap: 16,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    marginTop: 1,
  },
  addPlayerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: RCColors.pine,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RCRadius.pill,
  },
  addPlayerText: {
    color: RCColors.cream,
    fontSize: 12,
    fontWeight: '700',
  },
  playersList: {
    gap: 10,
  },
  playerCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: RCColors.border,
    gap: 10,
    ...RCShadow.card,
  },
  playerRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  playerDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playerDotText: {
    color: RCColors.white,
    fontSize: 13,
    fontWeight: '800',
  },
  nameInput: {
    flex: 1,
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 15,
    fontWeight: '600',
    color: RCColors.ink,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  hcpBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  hcpLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  hcpInput: {
    width: 34,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '700',
    color: RCColors.ink,
    paddingVertical: 4,
  },
  removeBtn: {
    padding: 6,
  },
  teeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  teeRowLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.inkMuted,
    marginRight: 2,
  },
  teePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.parchment,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  teePillSelected: {
    backgroundColor: RCColors.sageTint,
    borderColor: RCColors.pine,
  },
  teeCircle: {
    width: 9,
    height: 9,
    borderRadius: 5,
    borderWidth: 1,
  },
  teePillText: {
    fontSize: 11,
    fontWeight: '600',
    color: RCColors.inkMuted,
  },
  teePillTextSelected: {
    color: RCColors.pine,
    fontWeight: '800',
  },
  gamesList: {
    gap: 10,
  },
  gameCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  gameCardEnabled: {
    borderColor: RCColors.pine,
    borderWidth: 1.5,
  },
  gameCardDisabled: {
    opacity: 0.55,
  },
  gameCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  gameIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: RCColors.sageTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  gameCardTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: RCColors.ink,
  },
  gameCardMeta: {
    fontSize: 12,
    color: RCColors.inkMuted,
    marginTop: 2,
  },
  gameSettingsBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: RCColors.stone,
    gap: 10,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  settingLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: RCColors.ink,
  },
  settingSubLabel: {
    fontSize: 11,
    color: RCColors.inkMuted,
    marginTop: 1,
  },
  modeToggleWrap: {
    flexDirection: 'row',
    backgroundColor: RCColors.stone,
    borderRadius: RCRadius.pill,
    padding: 3,
  },
  modePill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
  },
  modePillActive: {
    backgroundColor: RCColors.pine,
  },
  modePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  modePillTextActive: {
    color: RCColors.cream,
  },
  stakeControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  stakePresetPill: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.parchment,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  stakePresetPillActive: {
    backgroundColor: RCColors.pine,
    borderColor: RCColors.pine,
  },
  stakePresetText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.ink,
  },
  stakePresetTextActive: {
    color: RCColors.brass,
  },
  stakeInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
    borderWidth: 1,
    borderColor: RCColors.border,
    paddingHorizontal: 6,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  dollarSign: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.barnwood,
    marginRight: 2,
  },
  stakeInput: {
    width: 44,
    fontSize: 14,
    fontWeight: '700',
    color: RCColors.ink,
    textAlign: 'right',
    paddingVertical: 2,
  },
  nassauStakesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  nassauStakeCol: {
    flex: 1,
    gap: 4,
  },
  nassauStakeLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.inkMuted,
  },
  pairingsBox: {
    gap: 8,
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
    padding: 10,
  },
  customPairsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  pairChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.cream,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  pairChipSelected: {
    backgroundColor: RCColors.pine,
    borderColor: RCColors.pine,
  },
  pairChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.ink,
  },
  pairChipTextSelected: {
    color: RCColors.cream,
  },
  rotStepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  rotStepBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: RCColors.sageTint,
    borderWidth: 1,
    borderColor: '#C5DBC9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rotStepVal: {
    minWidth: 24,
    textAlign: 'center',
    fontSize: 15,
    fontWeight: '800',
    color: RCColors.ink,
  },
  bankerPerPlayerBox: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
    padding: 10,
    gap: 8,
  },
  bankerPerPlayerHeading: {
    fontSize: 11,
    fontWeight: '800',
    color: RCColors.barnwood,
  },
  bankerPlayerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  bankerPlayerIdentity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  bankerPlayerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  bankerPlayerName: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.ink,
    flexShrink: 1,
  },
  startHoleCard: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: RCColors.border,
    gap: 10,
    ...RCShadow.card,
  },
  startHoleHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  otherHoleToggle: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RCRadius.pill,
    backgroundColor: RCColors.parchment,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  otherHoleToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: RCColors.barnwood,
  },
  startHoleQuickRow: {
    flexDirection: 'row',
    gap: 8,
  },
  startHoleBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RCRadius.sm,
    backgroundColor: RCColors.parchment,
    borderWidth: 1,
    borderColor: RCColors.border,
  },
  startHoleBtnActive: {
    backgroundColor: RCColors.pine,
    borderColor: RCColors.pine,
  },
  startHoleBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: RCColors.ink,
  },
  startHoleBtnTextActive: {
    color: RCColors.cream,
  },
  allHolesGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    paddingTop: 4,
  },
  holeNumChip: {
    width: 36,
    height: 32,
    borderRadius: RCRadius.sm,
    backgroundColor: RCColors.parchment,
    borderWidth: 1,
    borderColor: RCColors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  holeNumChipActive: {
    backgroundColor: RCColors.pine,
    borderColor: RCColors.pine,
  },
  holeNumChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: RCColors.ink,
  },
  holeNumChipTextActive: {
    color: RCColors.brass,
    fontWeight: '800',
  },
  teamsBox: {
    backgroundColor: RCColors.parchment,
    borderRadius: RCRadius.sm,
    padding: 10,
    gap: 8,
  },
  teamsHint: {
    fontSize: 11,
    color: RCColors.inkMuted,
    fontWeight: '600',
  },
  teamsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  teamCol: {
    flex: 1,
    gap: 6,
  },
  teamLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: RCColors.barnwood,
    letterSpacing: 0.8,
  },
  teamPlayerPill: {
    backgroundColor: RCColors.cream,
    borderRadius: RCRadius.sm,
    borderWidth: 1,
    borderColor: RCColors.border,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  teamPlayerText: {
    fontSize: 13,
    fontWeight: '700',
    color: RCColors.ink,
  },
  vsBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: RCColors.pine,
    alignItems: 'center',
    justifyContent: 'center',
  },
  vsText: {
    color: RCColors.brass,
    fontSize: 10,
    fontWeight: '800',
  },
  footerBarOuter: {
    backgroundColor: RCColors.cream,
    borderTopWidth: 1,
    borderTopColor: RCColors.border,
    padding: RCSpacing.lg,
  },
  footerBar: {
    width: '100%',
    maxWidth: RCLayout.maxContentWidth,
    alignSelf: 'center',
  },
  launchBtn: {
    backgroundColor: RCColors.pine,
    borderRadius: RCRadius.md,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...RCShadow.raised,
  },
  launchBtnText: {
    color: RCColors.white,
    fontSize: 16,
    fontWeight: '800',
  },
});
