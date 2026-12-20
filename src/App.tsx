import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  Award,
  BookOpen,
  Camera,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  RotateCcw,
  Settings,
  Shuffle,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { GroupCreatorPage } from './components/GroupCreatorPage';
import { LeaderboardModal } from './components/LeaderboardModal';
import { LobbyModal } from './components/LobbyModal';
import { OnlineRoomModal } from './components/OnlineRoomModal';
import { ParlorChat } from './components/ParlorChat';
import { RoleGlyph } from './components/RoleGlyph';
import { BurstRequest, RoyalTableStage } from './components/RoyalTableStage';
import { RulesModal } from './components/RulesModal';
import { ScoreboardModal } from './components/ScoreboardModal';
import {
  BOT_MODULES,
  BOT_MODULE_LIST,
  BotChatContext,
  BotMemoryMap,
  BotModuleId,
  chooseBotAccusation,
  chooseBotChainGuess,
  generateBotChatLine,
  pickTellForRoleAndModule,
  updateBotMemoryRound,
  updateBotMemorySwap,
} from './game/botBrain';
import {
  ROLE_DEFS,
  getExtraRoleIds,
  getRolePoints,
  getRolesForPlayerCount,
  shuffleArray,
} from './game/roles';
import { sound } from './game/sound';
import {
  buildDefaultPlayers,
  loadMatchHistory,
  loadSettings,
  saveMatchSummary,
  saveSettings,
} from './game/storage';
import {
  AppMode,
  CameraPreset,
  ChatMessage,
  GamePhase,
  GameSettings,
  OnlineRoom,
  PlayerConfig,
  PlayerRoundState,
  RevealedRoleInfo,
  RoleId,
  RoundLedgerEntry,
  RoundRecord,
  SavedMatchSummary,
  ScreenAnchor,
  SeatSecretDoc,
  SpeechCallout,
  SwapEvent,
  TellStyle,
  UserProfile,
} from './game/types';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  commitJudgmentAndLedger,
  createOnlineRoom,
  dealSecretsForRound,
  fetchAllSecretsAsHost,
  fetchUserActiveRooms,
  fillOpenSeatsWithBots,
  joinOnlineRoom,
  normalizeRoomCode,
  recordMatchStatsAndLeaderboard,
  revealSeatAndUpdateRoom,
  sendRoomChatMessage,
  submitPlayerAction,
  subscribeToMySecret,
  subscribeToRoom,
  subscribeToRoomMessages,
  subscribeToRoomRounds,
  swapSeatsAndUpdateRoom,
  syncUserProfile,
  updateRoomByHost,
} from './lib/roomService';

export default function App() {
  // --- Auth State ---
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [onlineError, setOnlineError] = useState('');

  // --- Mode & Modals ---
  const [appMode, setAppMode] = useState<AppMode>(() => {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('room')) {
      return 'online';
    }
    return 'online';
  });
  const [showRules, setShowRules] = useState(false);
  const [showScoreboard, setShowScoreboard] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showGroupCreator, setShowGroupCreator] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [onlineMessages, setOnlineMessages] = useState<ChatMessage[]>([]);
  const [localMessages, setLocalMessages] = useState<ChatMessage[]>([]);
  const [unreadChatCount, setUnreadChatCount] = useState(0);
  const [webglUnavailable, setWebglUnavailable] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const botMemoryRef = useRef<BotMemoryMap>({});
  const lastSeenMsgCountRef = useRef(0);

  // --- Shared Settings (Local + Room Creation defaults) ---
  const [settings, setSettings] = useState<GameSettings>(() => {
    const loaded = loadSettings();
    sound.setEnabled(loaded.soundEnabled);
    return loaded;
  });

  // --- Local Game State ---
  const [phase, setPhase] = useState<GamePhase>('lobby');
  const [roundNumber, setRoundNumber] = useState(1);
  const [roundStates, setRoundStates] = useState<PlayerRoundState[]>([]);
  const [totals, setTotals] = useState<Record<string, number>>({});
  const [history, setHistory] = useState<RoundRecord[]>([]);
  const [savedMatches, setSavedMatches] = useState<SavedMatchSummary[]>(() => loadMatchHistory());
  const [activeSeatIndex, setActiveSeatIndex] = useState(-1);
  const [accuserSeatIndex, setAccuserSeatIndex] = useState(-1);
  const [accusedSeatIndex, setAccusedSeatIndex] = useState(-1);
  const [lastJudgmentCorrect, setLastJudgmentCorrect] = useState<boolean | null>(null);
  const [lastStolenAmount, setLastStolenAmount] = useState(0);
  const [pendingPeekQueue, setPendingPeekQueue] = useState<number[]>([]);
  const [extraRevealQueue, setExtraRevealQueue] = useState<number[]>([]);
  const [chainTargetRole, setChainTargetRole] = useState<RoleId | null>(null);
  const [eliminatedSeatIndices, setEliminatedSeatIndices] = useState<number[]>([]);
  const [swapEvent, setSwapEvent] = useState<SwapEvent | null>(null);
  const [speech, setSpeech] = useState<SpeechCallout | null>(null);
  const swapIdRef = useRef(1);
  const lastOnlineSwapIdRef = useRef<number>(-1);

  // --- Online Multiplayer Room State ---
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [onlineRoom, setOnlineRoom] = useState<OnlineRoom | null>(null);
  const [onlineRounds, setOnlineRounds] = useState<RoundLedgerEntry[]>([]);
  const [activeRooms, setActiveRooms] = useState<OnlineRoom[]>([]);
  const [mySecret, setMySecret] = useState<SeatSecretDoc | null>(null);
  const [localPeekingOnline, setLocalPeekingOnline] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState(() => {
    if (typeof window !== 'undefined') {
      return normalizeRoomCode(new URLSearchParams(window.location.search).get('room') || '');
    }
    return '';
  });
  const [onlineBusy, setOnlineBusy] = useState(false);
  const hostActionLockRef = useRef<string>('');
  const lastOnlinePhaseRef = useRef<string>('lobby');
  const recordedMatchRoomRef = useRef<string | null>(null);
  const accuseCountsRef = useRef<Record<number, number>>({});

  // --- Stage Controls ---
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('tabletop');
  const [cameraResetSignal, setCameraResetSignal] = useState(0);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [anchors, setAnchors] = useState<ScreenAnchor[]>([]);
  const [burstRequest, setBurstRequest] = useState<BurstRequest | null>(null);
  const burstIdRef = useRef(1);
  const timerIdsRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timerIdsRef.current.forEach((id) => window.clearTimeout(id));
    timerIdsRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timerIdsRef.current.push(id);
    return id;
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  useEffect(() => {
    saveSettings(settings);
    sound.setEnabled(settings.soundEnabled);
  }, [settings]);

  // --- Firebase Auth Readiness Gate ---
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        try {
          const prof = await syncUserProfile(user);
          setUserProfile(prof);
          const rooms = await fetchUserActiveRooms(user.uid);
          setActiveRooms(rooms);
        } catch (err) {
          console.error('Profile sync failed:', err);
          setOnlineError('Unable to sync player profile. Please refresh and try again.');
        }
      } else {
        setUserProfile(null);
        setActiveRooms([]);
        setRoomCode(null);
        setOnlineRoom(null);
        setMySecret(null);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const emitBurst = useCallback((seatIndex: number, colorHex: string, count = 28) => {
    burstIdRef.current += 1;
    setBurstRequest({ id: burstIdRef.current, seatIndex, colorHex, count });
  }, []);

  // --- Subscribe to Live Online Room ---
  useEffect(() => {
    if (!roomCode || !authReady || !userProfile) return;
    const unsubRoom = subscribeToRoom(
      roomCode,
      (data) => {
        setOnlineRoom(data);
        if (!data) {
          setOnlineError('This room is no longer available.');
          setRoomCode(null);
        }
      },
      (err) => {
        setOnlineError(err.message);
      }
    );
    const unsubRounds = subscribeToRoomRounds(roomCode, setOnlineRounds);
    const unsubMessages = subscribeToRoomMessages(roomCode, setOnlineMessages);
    return () => {
      unsubRoom();
      unsubRounds();
      unsubMessages();
    };
  }, [roomCode, authReady, userProfile]);

  // Reset seen chat pointer when switching room/mode
  useEffect(() => {
    lastSeenMsgCountRef.current = 0;
    setUnreadChatCount(0);
  }, [roomCode, appMode]);

  // Track unread chat messages arriving while the drawer is closed
  useEffect(() => {
    const activeMsgs = appMode === 'online' && onlineRoom ? onlineMessages : localMessages;
    if (chatOpen) {
      lastSeenMsgCountRef.current = activeMsgs.length;
      setUnreadChatCount(0);
    } else if (activeMsgs.length > lastSeenMsgCountRef.current) {
      setUnreadChatCount((c) => c + (activeMsgs.length - lastSeenMsgCountRef.current));
      lastSeenMsgCountRef.current = activeMsgs.length;
    } else if (activeMsgs.length < lastSeenMsgCountRef.current) {
      lastSeenMsgCountRef.current = activeMsgs.length;
      setUnreadChatCount(0);
    }
  }, [appMode, chatOpen, localMessages, onlineMessages, onlineRoom]);

  const emitBotBanterLocal = useCallback(
    (
      context: BotChatContext,
      playersList: PlayerConfig[],
      statesList: PlayerRoundState[],
      targetSeatIdx?: number,
      chance = 0.65
    ) => {
      const bots = playersList.filter((p) => !p.isHuman);
      if (bots.length === 0 || Math.random() > chance) return;
      const bot = bots[Math.floor(Math.random() * bots.length)];
      const otherPlayers = playersList.filter((p) => p.seatIndex !== bot.seatIndex);
      const targetName =
        targetSeatIdx !== undefined && playersList[targetSeatIdx]
          ? playersList[targetSeatIdx].name
          : otherPlayers[Math.floor(Math.random() * otherPlayers.length)]?.name;
      const line = generateBotChatLine(
        bot.botModule ?? 'random',
        statesList[bot.seatIndex]?.roleId ?? null,
        context,
        targetName
      );
      if (!line) return;
      schedule(() => {
        setLocalMessages((prev) => [
          ...prev.slice(-59),
          {
            id: `${Date.now()}_bot_${Math.random()}`,
            senderUid: bot.id,
            senderName: bot.name,
            seatIndex: bot.seatIndex,
            isBot: true,
            text: line,
            createdAtMs: Date.now(),
          },
        ]);
      }, 650 + Math.floor(Math.random() * 850));
    },
    [schedule]
  );

  const emitBotBanterOnline = useCallback(
    (
      room: OnlineRoom,
      context: BotChatContext,
      targetSeatIdx?: number,
      roleHint?: RoleId | null,
      chance = 0.65
    ) => {
      if (!userProfile || room.hostUid !== userProfile.uid) return;
      const bots = room.seats.filter((s) => s.isBot);
      if (bots.length === 0 || Math.random() > chance) return;
      const bot = bots[Math.floor(Math.random() * bots.length)];
      const others = room.seats.filter((s) => !s.isEmpty && s.seatIndex !== bot.seatIndex);
      const targetName =
        targetSeatIdx !== undefined && room.seats[targetSeatIdx]
          ? room.seats[targetSeatIdx].name
          : others[Math.floor(Math.random() * others.length)]?.name;
      const line = generateBotChatLine(
        bot.botModule ?? 'random',
        roleHint ?? room.revealedRoles[String(bot.seatIndex)]?.roleId ?? null,
        context,
        targetName
      );
      if (!line) return;
      schedule(() => {
        sendRoomChatMessage(
          room.code,
          userProfile.uid,
          bot.name,
          bot.seatIndex,
          line,
          true
        ).catch(() => {});
      }, 700 + Math.floor(Math.random() * 850));
    },
    [schedule, userProfile]
  );

  const myOnlineSeatIndex = useMemo(() => {
    if (!onlineRoom || !userProfile) return -1;
    return onlineRoom.seats.findIndex((s) => s.uid === userProfile.uid);
  }, [onlineRoom, userProfile]);

  const isOnlineHost = Boolean(
    onlineRoom && userProfile && onlineRoom.hostUid === userProfile.uid
  );

  // Subscribe strictly to MY private secret chit document
  useEffect(() => {
    if (!roomCode || myOnlineSeatIndex < 0 || !onlineRoom || onlineRoom.roundNumber < 1) {
      setMySecret(null);
      return;
    }
    return subscribeToMySecret(roomCode, myOnlineSeatIndex, setMySecret);
  }, [roomCode, myOnlineSeatIndex, onlineRoom?.roundNumber]);

  // Play synced 3D sounds & celebration bursts on online phase transitions
  useEffect(() => {
    if (appMode !== 'online' || !onlineRoom) return;
    const key = `${onlineRoom.roundNumber}:${onlineRoom.phase}:${onlineRoom.activeSeatIndex}`;
    if (lastOnlinePhaseRef.current === key) return;
    lastOnlinePhaseRef.current = key;

    if (onlineRoom.phase === 'shuffle_toss') {
      setLocalPeekingOnline(false);
      sound.playShuffle();
      schedule(() => sound.playTossBounce(0), 1080);
      schedule(() => sound.playTossBounce(0.12), 1080);
    } else if (onlineRoom.phase === 'draw') {
      sound.playPaperFlip();
    } else if (onlineRoom.phase === 'king_reveal') {
      sound.playRoyalChime('king');
      emitBurst(onlineRoom.activeSeatIndex, ROLE_DEFS.king.accentHex, 24);
    } else if (onlineRoom.phase === 'queen_reveal') {
      sound.playRoyalChime('queen');
      emitBurst(onlineRoom.activeSeatIndex, ROLE_DEFS.queen.accentHex, 20);
    } else if (onlineRoom.phase === 'minister_reveal') {
      sound.playRoyalChime('minister');
      emitBurst(onlineRoom.activeSeatIndex, ROLE_DEFS.minister.accentHex, 18);
    } else if (onlineRoom.phase === 'police_reveal') {
      sound.playRoyalChime('police');
      emitBurst(onlineRoom.activeSeatIndex, ROLE_DEFS.police.accentHex, 18);
    } else if (onlineRoom.phase === 'extra_reveal') {
      sound.playRoyalChime('extra');
      emitBurst(onlineRoom.activeSeatIndex, '#9a78c2', 14);
    } else if (onlineRoom.phase === 'accusation') {
      sound.playSuspensePulse();
    } else if (onlineRoom.phase === 'judgment_reveal') {
      if (onlineRoom.lastJudgmentCorrect) {
        sound.playCaughtFanfare();
        emitBurst(onlineRoom.accusedSeatIndex, '#39b88a', 42);
      } else {
        sound.playTheftSting();
        const thiefEntry = Object.entries(onlineRoom.revealedRoles).find(
          ([, info]) => info.roleId === 'thief'
        );
        emitBurst(thiefEntry ? Number(thiefEntry[0]) : onlineRoom.accusedSeatIndex, '#d94848', 42);
      }
    } else if (onlineRoom.phase === 'match_over') {
      sound.playCaughtFanfare();
      const sorted = [...onlineRoom.seats].sort((a, b) => b.totalScore - a.totalScore);
      if (sorted[0]) emitBurst(sorted[0].seatIndex, '#f5ca60', 55);
      // Record my own personal leaderboard stats once
      if (userProfile && recordedMatchRoomRef.current !== onlineRoom.code) {
        recordedMatchRoomRef.current = onlineRoom.code;
        const mySeat = onlineRoom.seats.find((s) => s.uid === userProfile.uid);
        if (mySeat) {
          const didWin = sorted[0]?.uid === userProfile.uid;
          recordMatchStatsAndLeaderboard(userProfile, mySeat.totalScore, didWin)
            .then((updated) => setUserProfile(updated))
            .catch(() => {});
        }
      }
    }
  }, [appMode, emitBurst, onlineRoom, schedule, userProfile]);

  // Play swap sound across every connected online client whenever a swapEvent arrives
  useEffect(() => {
    if (appMode !== 'online' || !onlineRoom?.swapEvent) return;
    if (onlineRoom.swapEvent.id !== lastOnlineSwapIdRef.current) {
      lastOnlineSwapIdRef.current = onlineRoom.swapEvent.id;
      sound.playSwap();
    }
  }, [appMode, onlineRoom?.swapEvent]);

  // --- Online Room Host Engine Helpers ---
  const onlineStartRound = useCallback(
    async (room: OnlineRoom, nextRound: number) => {
      if (!userProfile) return;
      const filledSeats = fillOpenSeatsWithBots(room.seats, room.botFillMode);
      const rolePool = shuffleArray(getRolesForPlayerCount(room.playerCount));
      const secrets = filledSeats.map((_, idx) => {
        const roleId = rolePool[idx];
        return {
          seatIndex: idx,
          roleId,
          pointsOnChit: getRolePoints(roleId, room.pointPreset),
        };
      });
      const tellsBySeat: Record<string, TellStyle> = {};
      secrets.forEach((sec) => {
        const seat = filledSeats[sec.seatIndex];
        tellsBySeat[String(sec.seatIndex)] = pickTellForRoleAndModule(
          sec.roleId,
          seat.isBot ? seat.botModule ?? 'random' : undefined
        );
      });

      const extraQueue =
        room.playerCount >= 6 && room.extraRoleBehavior === 'reveal_chain'
          ? getExtraRoleIds(room.playerCount)
              .map((rid) => secrets.find((s) => s.roleId === rid)?.seatIndex ?? -1)
              .filter((idx) => idx >= 0)
          : [];

      await dealSecretsForRound(room.code, userProfile.uid, nextRound, filledSeats, secrets, {
        status: 'playing',
        phase: 'shuffle_toss',
        roundNumber: nextRound,
        seats: filledSeats,
        activeSeatIndex: -1,
        accuserSeatIndex: -1,
        accusedSeatIndex: -1,
        chainTargetRole: null,
        eliminatedSeatIndices: [],
        swapEvent: null,
        lastJudgmentCorrect: null,
        lastStolenAmount: 0,
        revealedRoles: {},
        extraRevealQueue: extraQueue,
        tellsBySeat,
        pendingAccusedSeatIndex: -1,
        pendingActionType: 'none',
        pendingActionByUid: null,
        speech: {
          seatIndex: -1,
          speakerName: `Round ${nextRound}`,
          text: 'Shaking & tossing the folded chits...',
          tone: 'royal',
        },
      });

      schedule(() => {
        updateRoomByHost(room.code, {
          phase: 'draw',
          speech: {
            seatIndex: -1,
            speakerName: 'Draw Your Chit',
            text: 'Tap Peek My Chit to inspect your secret role before the King calls.',
            tone: 'neutral',
          },
        }).catch(() => {});
        emitBotBanterOnline({ ...room, seats: filledSeats }, 'draw', undefined, null, 0.72);
      }, 1600);
    },
    [emitBotBanterOnline, schedule, userProfile]
  );

  const onlineResolveAccusation = useCallback(
    async (room: OnlineRoom, accuserIdx: number, accusedIdx: number) => {
      const secrets = await fetchAllSecretsAsHost(room.code);
      const sortedSecrets = [...secrets].sort((a, b) => a.seatIndex - b.seatIndex);
      const thief = sortedSecrets.find((s) => s.roleId === 'thief');
      const accuser = sortedSecrets.find((s) => s.seatIndex === accuserIdx);
      if (!thief || !accuser) return;

      const wasCorrect = accusedIdx === thief.seatIndex;
      const stolenAmount = wasCorrect ? 0 : accuser.pointsOnChit;
      accuseCountsRef.current[accusedIdx] = (accuseCountsRef.current[accusedIdx] ?? 0) + 1;
      botMemoryRef.current = updateBotMemoryRound(
        botMemoryRef.current,
        thief.seatIndex,
        accusedIdx,
        wasCorrect,
        room.seats.length
      );

      const revealedNext: Record<string, RevealedRoleInfo> = {};
      const results: RoundLedgerEntry['results'] = [];

      const updatedSeats = room.seats.map((seat) => {
        const sec = sortedSecrets.find((s) => s.seatIndex === seat.seatIndex);
        if (!sec) return seat;
        let roundPoints = sec.pointsOnChit;
        let stolenFrom = false;
        let stolePoints = false;
        if (!wasCorrect) {
          if (seat.seatIndex === accuserIdx) {
            roundPoints = 0;
            stolenFrom = true;
          } else if (seat.seatIndex === thief.seatIndex) {
            roundPoints = stolenAmount;
            stolePoints = true;
          }
        }
        revealedNext[String(seat.seatIndex)] = {
          roleId: sec.roleId,
          pointsOnChit: sec.pointsOnChit,
          roundPoints,
          stolenFrom,
          stolePoints,
        };
        results.push({
          seatIndex: seat.seatIndex,
          name: seat.name,
          roleId: sec.roleId,
          roundPoints,
          stolenFrom,
          stolePoints,
        });
        return { ...seat, totalScore: seat.totalScore + roundPoints };
      });

      const accuserName = room.seats[accuserIdx]?.name || 'Detective';
      const accusedName = room.seats[accusedIdx]?.name || 'Suspect';
      const thiefName = room.seats[thief.seatIndex]?.name || 'Thief';

      const speechOut: SpeechCallout = wasCorrect
        ? {
            seatIndex: accuserIdx,
            speakerName: accuserName,
            text: `Caught! ${accusedName} is the Thief!`,
            subtext: `Everyone keeps their chit points. ${thiefName} scores 0.`,
            tone: 'success',
          }
        : {
            seatIndex: thief.seatIndex,
            speakerName: thiefName,
            roleId: 'thief',
            text: `Escaped! ${accusedName} was innocent!`,
            subtext: `${thiefName} steals ${stolenAmount.toLocaleString()} points from ${accuserName}.`,
            tone: 'theft',
          };

      await commitJudgmentAndLedger(
        room.code,
        {
          roundNumber: room.roundNumber,
          accuserSeatIndex: accuserIdx,
          accusedSeatIndex: accusedIdx,
          thiefSeatIndex: thief.seatIndex,
          wasCorrect,
          stolenAmount,
          results,
        },
        updatedSeats,
        revealedNext,
        speechOut
      );

      emitBotBanterOnline(
        { ...room, seats: updatedSeats, revealedRoles: revealedNext },
        wasCorrect ? 'caught' : 'escaped',
        thief.seatIndex,
        null,
        0.85
      );

      schedule(() => {
        updateRoomByHost(room.code, { phase: 'round_summary' }).catch(() => {});
      }, 1900);
    },
    [emitBotBanterOnline, schedule]
  );

  const onlineAdvanceChain = useCallback(
    async (room: OnlineRoom) => {
      const secrets = await fetchAllSecretsAsHost(room.code);
      const findByRole = (rid: RoleId) => secrets.find((s) => s.roleId === rid);
      const nextRevealed = { ...room.revealedRoles };

      if (room.phase === 'draw') {
        const king = findByRole('king');
        if (!king) return;
        const hasQueen = Boolean(findByRole('queen'));
        const swapMode = room.swapOnWrongGuess !== false;
        const targetRole: RoleId | null = swapMode ? (hasQueen ? 'queen' : 'minister') : null;
        nextRevealed[String(king.seatIndex)] = {
          roleId: 'king',
          pointsOnChit: king.pointsOnChit,
          roundPoints: 0,
        };
        await revealSeatAndUpdateRoom(
          room.code,
          king.seatIndex,
          nextRevealed[String(king.seatIndex)],
          nextRevealed,
          {
            phase: 'king_reveal',
            activeSeatIndex: king.seatIndex,
            chainTargetRole: targetRole,
            eliminatedSeatIndices: [],
            pendingActionType: 'none',
            pendingActionByUid: null,
            speech: {
              seatIndex: king.seatIndex,
              speakerName: room.seats[king.seatIndex]?.name || 'King',
              roleId: 'king',
              text: targetRole
                ? `“Who is my ${ROLE_DEFS[targetRole].englishName}?”`
                : hasQueen
                  ? '“Who is my Queen?”'
                  : '“Who is my Minister?”',
              subtext: targetRole
                ? 'Choose a seated player — wrong guess swaps places!'
                : 'Raja reveals first and commands the chain.',
              tone: targetRole ? 'alert' : 'royal',
            },
          }
        );
        return;
      }

      if (room.phase === 'king_reveal') {
        const queen = findByRole('queen');
        if (queen) {
          nextRevealed[String(queen.seatIndex)] = {
            roleId: 'queen',
            pointsOnChit: queen.pointsOnChit,
            roundPoints: 0,
          };
          await revealSeatAndUpdateRoom(
            room.code,
            queen.seatIndex,
            nextRevealed[String(queen.seatIndex)],
            nextRevealed,
            {
              phase: 'queen_reveal',
              activeSeatIndex: queen.seatIndex,
              pendingActionType: 'none',
              pendingActionByUid: null,
              speech: {
                seatIndex: queen.seatIndex,
                speakerName: room.seats[queen.seatIndex]?.name || 'Queen',
                roleId: 'queen',
                text: '“I am your Queen! Who is my Minister?”',
                tone: 'royal',
              },
            }
          );
          return;
        }
        const minister = findByRole('minister');
        if (!minister) return;
        nextRevealed[String(minister.seatIndex)] = {
          roleId: 'minister',
          pointsOnChit: minister.pointsOnChit,
          roundPoints: 0,
        };
        const isDirect = room.ruleVariant === 'direct' || room.playerCount === 4;
        await revealSeatAndUpdateRoom(
          room.code,
          minister.seatIndex,
          nextRevealed[String(minister.seatIndex)],
          nextRevealed,
          {
            phase: 'minister_reveal',
            activeSeatIndex: minister.seatIndex,
            pendingActionType: 'none',
            pendingActionByUid: null,
            speech: {
              seatIndex: minister.seatIndex,
              speakerName: room.seats[minister.seatIndex]?.name || 'Minister',
              roleId: 'minister',
              text: isDirect ? '“I am the Minister! I will find the Thief.”' : '“Who is my Police?”',
              tone: 'royal',
            },
          }
        );
        return;
      }

      if (room.phase === 'queen_reveal' || room.phase === 'extra_reveal') {
        if (room.extraRevealQueue.length > 0) {
          const nextSeat = room.extraRevealQueue[0];
          const sec = secrets.find((s) => s.seatIndex === nextSeat);
          if (sec) {
            nextRevealed[String(nextSeat)] = {
              roleId: sec.roleId,
              pointsOnChit: sec.pointsOnChit,
              roundPoints: 0,
            };
            await revealSeatAndUpdateRoom(
              room.code,
              nextSeat,
              nextRevealed[String(nextSeat)],
              nextRevealed,
              {
                phase: 'extra_reveal',
                activeSeatIndex: nextSeat,
                extraRevealQueue: room.extraRevealQueue.slice(1),
                pendingActionType: 'none',
                pendingActionByUid: null,
                speech: {
                  seatIndex: nextSeat,
                  speakerName: room.seats[nextSeat]?.name || 'Guard',
                  roleId: sec.roleId,
                  text: `“I am the ${ROLE_DEFS[sec.roleId].englishName}!”`,
                  tone: 'royal',
                },
              }
            );
            return;
          }
        }
        const minister = findByRole('minister');
        if (!minister) return;
        nextRevealed[String(minister.seatIndex)] = {
          roleId: 'minister',
          pointsOnChit: minister.pointsOnChit,
          roundPoints: 0,
        };
        const isDirect = room.ruleVariant === 'direct' || room.playerCount === 4;
        const swapTarget: RoleId | null =
          room.swapOnWrongGuess !== false && !isDirect ? 'police' : null;
        await revealSeatAndUpdateRoom(
          room.code,
          minister.seatIndex,
          nextRevealed[String(minister.seatIndex)],
          nextRevealed,
          {
            phase: 'minister_reveal',
            activeSeatIndex: minister.seatIndex,
            chainTargetRole: swapTarget,
            eliminatedSeatIndices: [],
            pendingActionType: 'none',
            pendingActionByUid: null,
            speech: {
              seatIndex: minister.seatIndex,
              speakerName: room.seats[minister.seatIndex]?.name || 'Minister',
              roleId: 'minister',
              text: isDirect
                ? '“I am your Minister! Time to catch the Thief.”'
                : '“I am your Minister! Who is my Police?”',
              subtext: swapTarget
                ? 'Choose a seated player — wrong guess swaps places!'
                : undefined,
              tone: swapTarget ? 'alert' : 'royal',
            },
          }
        );
        return;
      }

      if (room.phase === 'minister_reveal') {
        const minister = findByRole('minister');
        const isDirect = room.ruleVariant === 'direct' || room.playerCount === 4;
        if (isDirect && minister) {
          await updateRoomByHost(room.code, {
            phase: 'accusation',
            activeSeatIndex: minister.seatIndex,
            accuserSeatIndex: minister.seatIndex,
            accusedSeatIndex: -1,
            pendingActionType: 'none',
            pendingActionByUid: null,
            speech: {
              seatIndex: minister.seatIndex,
              speakerName: room.seats[minister.seatIndex]?.name || 'Minister',
              roleId: 'minister',
              text: `${room.seats[minister.seatIndex]?.name || 'Minister'} must accuse the Thief!`,
              subtext: room.seats[minister.seatIndex]?.isBot
                ? `${BOT_MODULES[room.seats[minister.seatIndex]?.botModule ?? 'random'].label} analyzing suspects...`
                : 'Click a seated suspect on the 3D table.',
              tone: 'alert',
            },
          });
          return;
        }
        const police = findByRole('police');
        if (!police) return;
        nextRevealed[String(police.seatIndex)] = {
          roleId: 'police',
          pointsOnChit: police.pointsOnChit,
          roundPoints: 0,
        };
        await revealSeatAndUpdateRoom(
          room.code,
          police.seatIndex,
          nextRevealed[String(police.seatIndex)],
          nextRevealed,
          {
            phase: 'police_reveal',
            activeSeatIndex: police.seatIndex,
            pendingActionType: 'none',
            pendingActionByUid: null,
            speech: {
              seatIndex: police.seatIndex,
              speakerName: room.seats[police.seatIndex]?.name || 'Police',
              roleId: 'police',
              text: '“I am the Police! Who is hiding as the Thief?”',
              tone: 'royal',
            },
          }
        );
        return;
      }

      if (room.phase === 'police_reveal') {
        const police = findByRole('police');
        if (!police) return;
        await updateRoomByHost(room.code, {
          phase: 'accusation',
          activeSeatIndex: police.seatIndex,
          accuserSeatIndex: police.seatIndex,
          accusedSeatIndex: -1,
          pendingActionType: 'none',
          pendingActionByUid: null,
          speech: {
            seatIndex: police.seatIndex,
            speakerName: room.seats[police.seatIndex]?.name || 'Police',
            roleId: 'police',
            text: `${room.seats[police.seatIndex]?.name || 'Police'} must accuse the Thief!`,
            subtext: room.seats[police.seatIndex]?.isBot
              ? `${BOT_MODULES[room.seats[police.seatIndex]?.botModule ?? 'random'].label} analyzing suspects...`
              : 'Click a seated suspect on the 3D table.',
            tone: 'alert',
          },
        });
      }
    },
    []
  );

  const onlineResolveChainGuess = useCallback(
    async (room: OnlineRoom, callerIdx: number, pickedIdx: number, targetRole: RoleId) => {
      const secrets = await fetchAllSecretsAsHost(room.code);
      const secA = secrets.find((s) => s.seatIndex === callerIdx);
      const secB = secrets.find((s) => s.seatIndex === pickedIdx);
      if (!secA || !secB) return;

      const callerName = room.seats[callerIdx]?.name || 'Player';
      const pickedName = room.seats[pickedIdx]?.name || 'Player';
      const targetDef = ROLE_DEFS[targetRole];
      const callerDef = ROLE_DEFS[secA.roleId];
      const nextRevealed = { ...room.revealedRoles };

      if (secB.roleId === targetRole) {
        // RIGHT GUESS! Reveal target role and advance chain
        nextRevealed[String(pickedIdx)] = {
          roleId: secB.roleId,
          pointsOnChit: secB.pointsOnChit,
          roundPoints: 0,
        };
        const isDirect = room.ruleVariant === 'direct' || room.playerCount === 4;
        if (targetRole === 'queen') {
          await revealSeatAndUpdateRoom(
            room.code,
            pickedIdx,
            nextRevealed[String(pickedIdx)],
            nextRevealed,
            {
              phase: 'queen_reveal',
              activeSeatIndex: pickedIdx,
              chainTargetRole: room.extraRevealQueue.length > 0 ? null : 'minister',
              eliminatedSeatIndices: [],
              pendingAccusedSeatIndex: -1,
              pendingActionType: 'none',
              pendingActionByUid: null,
              speech: {
                seatIndex: pickedIdx,
                speakerName: pickedName,
                roleId: 'queen',
                text: `Right! ${pickedName} is the Queen!`,
                subtext:
                  room.extraRevealQueue.length > 0
                    ? 'Reveal extra roles next.'
                    : `${pickedName} now chooses who is the Minister — wrong guess swaps places!`,
                tone: 'success',
              },
            }
          );
          return;
        }
        if (targetRole === 'minister') {
          await revealSeatAndUpdateRoom(
            room.code,
            pickedIdx,
            nextRevealed[String(pickedIdx)],
            nextRevealed,
            {
              phase: 'minister_reveal',
              activeSeatIndex: pickedIdx,
              chainTargetRole: isDirect ? null : 'police',
              eliminatedSeatIndices: [],
              pendingAccusedSeatIndex: -1,
              pendingActionType: 'none',
              pendingActionByUid: null,
              speech: {
                seatIndex: pickedIdx,
                speakerName: pickedName,
                roleId: 'minister',
                text: `Right! ${pickedName} is the Minister!`,
                subtext: isDirect
                  ? `${pickedName} will now unmask the Thief.`
                  : `${pickedName} now chooses who is the Police — wrong guess swaps places!`,
                tone: 'success',
              },
            }
          );
          if (isDirect) {
            schedule(() => {
              updateRoomByHost(room.code, {
                phase: 'accusation',
                activeSeatIndex: pickedIdx,
                accuserSeatIndex: pickedIdx,
                accusedSeatIndex: -1,
                chainTargetRole: null,
                speech: {
                  seatIndex: pickedIdx,
                  speakerName: pickedName,
                  roleId: 'minister',
                  text: `${pickedName} must accuse the Thief!`,
                  subtext: 'Click a seated suspect on the 3D table.',
                  tone: 'alert',
                },
              }).catch(() => {});
            }, 1250);
          }
          return;
        }
        if (targetRole === 'police') {
          await revealSeatAndUpdateRoom(
            room.code,
            pickedIdx,
            nextRevealed[String(pickedIdx)],
            nextRevealed,
            {
              phase: 'police_reveal',
              activeSeatIndex: pickedIdx,
              chainTargetRole: null,
              eliminatedSeatIndices: [],
              pendingAccusedSeatIndex: -1,
              pendingActionType: 'none',
              pendingActionByUid: null,
              speech: {
                seatIndex: pickedIdx,
                speakerName: pickedName,
                roleId: 'police',
                text: `Right! ${pickedName} is the Police!`,
                subtext: `${pickedName} will now accuse the Thief.`,
                tone: 'success',
              },
            }
          );
          schedule(() => {
            updateRoomByHost(room.code, {
              phase: 'accusation',
              activeSeatIndex: pickedIdx,
              accuserSeatIndex: pickedIdx,
              accusedSeatIndex: -1,
              chainTargetRole: null,
              speech: {
                seatIndex: pickedIdx,
                speakerName: pickedName,
                roleId: 'police',
                text: `${pickedName} must accuse the Thief!`,
                subtext: 'Click a seated suspect on the 3D table.',
                tone: 'alert',
              },
            }).catch(() => {});
          }, 1250);
        }
        return;
      }

      // WRONG GUESS! Both players SWAP roles & places!
      botMemoryRef.current = updateBotMemorySwap(botMemoryRef.current, callerIdx, pickedIdx);
      delete nextRevealed[String(callerIdx)];
      nextRevealed[String(pickedIdx)] = {
        roleId: secA.roleId,
        pointsOnChit: secA.pointsOnChit,
        roundPoints: 0,
      };
      const prevElim = room.eliminatedSeatIndices ?? [];
      const nextElim = prevElim.includes(callerIdx) ? prevElim : [...prevElim, callerIdx];
      const nextSwapId = Date.now();
      await swapSeatsAndUpdateRoom(room.code, callerIdx, secA, pickedIdx, secB, nextRevealed, {
        activeSeatIndex: pickedIdx,
        chainTargetRole: targetRole,
        eliminatedSeatIndices: nextElim,
        swapEvent: {
          id: nextSwapId,
          fromSeat: callerIdx,
          toSeat: pickedIdx,
          roleId: secA.roleId,
        },
        speech: {
          seatIndex: pickedIdx,
          speakerName: pickedName,
          roleId: secA.roleId,
          text: `Wrong! ${callerName} & ${pickedName} swapped!`,
          subtext: `${pickedName} is now ${callerDef.englishName} and guesses the ${targetDef.englishName}!`,
          tone: 'theft',
        },
      });
      emitBotBanterOnline(room, 'swap', pickedIdx, null, 0.78);
    },
    [emitBotBanterOnline, schedule]
  );

  // Host reacts to guest pendingAction intents AND executes bot turns automatically
  useEffect(() => {
    if (appMode !== 'online' || !onlineRoom || !isOnlineHost || onlineRoom.status !== 'playing') {
      return;
    }

    // 1. Handle remote player intents
    if (onlineRoom.pendingActionType === 'guess' && onlineRoom.chainTargetRole) {
      const targetIdx = onlineRoom.pendingAccusedSeatIndex ?? -1;
      const lockKey = `guess:${onlineRoom.roundNumber}:${onlineRoom.activeSeatIndex}:${targetIdx}:${onlineRoom.swapEvent?.id ?? 0}`;
      if (targetIdx >= 0 && hostActionLockRef.current !== lockKey) {
        hostActionLockRef.current = lockKey;
        onlineResolveChainGuess(
          onlineRoom,
          onlineRoom.activeSeatIndex,
          targetIdx,
          onlineRoom.chainTargetRole
        ).catch(console.error);
      }
      return;
    }

    if (onlineRoom.pendingActionType === 'accuse' && onlineRoom.phase === 'accusation') {
      const targetIdx = onlineRoom.pendingAccusedSeatIndex ?? -1;
      const lockKey = `accuse:${onlineRoom.roundNumber}:${targetIdx}`;
      if (targetIdx >= 0 && hostActionLockRef.current !== lockKey) {
        hostActionLockRef.current = lockKey;
        onlineResolveAccusation(onlineRoom, onlineRoom.accuserSeatIndex, targetIdx).catch(
          console.error
        );
      }
      return;
    }

    if (onlineRoom.pendingActionType === 'advance') {
      const lockKey = `adv:${onlineRoom.roundNumber}:${onlineRoom.phase}`;
      if (hostActionLockRef.current !== lockKey) {
        hostActionLockRef.current = lockKey;
        onlineAdvanceChain(onlineRoom).catch(console.error);
      }
      return;
    }

    // 2. Host auto-drives BOT guesses during King / Queen / Minister Guess & Swap chain!
    if (
      onlineRoom.chainTargetRole &&
      ['king_reveal', 'queen_reveal', 'minister_reveal'].includes(onlineRoom.phase) &&
      onlineRoom.activeSeatIndex >= 0
    ) {
      const callerSeat = onlineRoom.seats[onlineRoom.activeSeatIndex];
      if (callerSeat?.isBot) {
        const elim = onlineRoom.eliminatedSeatIndices ?? [];
        const lockKey = `botGuess:${onlineRoom.roundNumber}:${onlineRoom.phase}:${onlineRoom.activeSeatIndex}:${elim.length}`;
        if (hostActionLockRef.current !== lockKey) {
          hostActionLockRef.current = lockKey;
          const candidates = onlineRoom.seats
            .filter(
              (s) =>
                s.seatIndex !== onlineRoom.activeSeatIndex &&
                !onlineRoom.revealedRoles[String(s.seatIndex)] &&
                !elim.includes(s.seatIndex)
            )
            .map((s) => ({
              seatIndex: s.seatIndex,
              tellStyle: onlineRoom.tellsBySeat[String(s.seatIndex)] ?? 'calm',
            }));
          if (candidates.length > 0) {
            const pick = chooseBotChainGuess(
              callerSeat.botModule ?? 'random',
              onlineRoom.chainTargetRole,
              candidates,
              botMemoryRef.current
            );
            const targetRole = onlineRoom.chainTargetRole;
            schedule(() => {
              onlineResolveChainGuess(onlineRoom, onlineRoom.activeSeatIndex, pick, targetRole).catch(
                console.error
              );
            }, 1450);
          }
        }
      }
      return;
    }

    // 3. Host auto-drives BOT accusation using the bot's assigned strategy module!
    if (onlineRoom.phase === 'accusation' && onlineRoom.accuserSeatIndex >= 0) {
      const accuserSeat = onlineRoom.seats[onlineRoom.accuserSeatIndex];
      if (accuserSeat?.isBot) {
        const lockKey = `botAccuse:${onlineRoom.roundNumber}:${onlineRoom.accuserSeatIndex}`;
        if (hostActionLockRef.current !== lockKey) {
          hostActionLockRef.current = lockKey;
          const candidates = onlineRoom.seats
            .filter(
              (s) =>
                s.seatIndex !== onlineRoom.accuserSeatIndex &&
                !onlineRoom.revealedRoles[String(s.seatIndex)]
            )
            .map((s) => ({
              seatIndex: s.seatIndex,
              tellStyle: onlineRoom.tellsBySeat[String(s.seatIndex)] ?? 'calm',
              recentAccuseCount: accuseCountsRef.current[s.seatIndex] ?? 0,
            }));
          const pick = chooseBotAccusation(
            accuserSeat.botModule ?? 'random',
            candidates,
            botMemoryRef.current
          );
          schedule(() => {
            if (pick >= 0) {
              onlineResolveAccusation(onlineRoom, onlineRoom.accuserSeatIndex, pick).catch(
                console.error
              );
            }
          }, 1650);
        }
      }
    }
  }, [
    appMode,
    isOnlineHost,
    onlineAdvanceChain,
    onlineResolveAccusation,
    onlineResolveChainGuess,
    onlineRoom,
    schedule,
  ]);

  // --- Auth & Online Room Handlers ---
  const handleSignIn = async () => {
    setOnlineError('');
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Google sign-in was cancelled.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setRoomCode(null);
    setOnlineRoom(null);
  };

  const handleCreateOnlineRoom = async () => {
    if (!userProfile) return;
    setOnlineError('');
    setOnlineBusy(true);
    try {
      const code = await createOnlineRoom(userProfile, {
        groupName: settings.groupName,
        playerCount: settings.playerCount,
        totalRounds: settings.totalRounds,
        pointPreset: settings.pointPreset,
        ruleVariant: settings.ruleVariant,
        swapOnWrongGuess: settings.swapOnWrongGuess,
        extraRoleBehavior: settings.extraRoleBehavior,
        botFillMode: settings.botFillMode,
      });
      recordedMatchRoomRef.current = null;
      accuseCountsRef.current = {};
      botMemoryRef.current = {};
      setRoomCode(code);
      setShowGroupCreator(false);
      const url = new URL(window.location.href);
      url.searchParams.set('room', code);
      window.history.replaceState({}, '', url.toString());
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Could not create room.');
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleJoinOnlineRoom = async (explicitCode?: string) => {
    if (!userProfile) return;
    const code = normalizeRoomCode(explicitCode ?? joinCodeInput);
    setOnlineError('');
    setOnlineBusy(true);
    try {
      const res = await joinOnlineRoom(code, userProfile);
      setRoomCode(res.room.code);
      setOnlineRoom(res.room);
      const url = new URL(window.location.href);
      url.searchParams.set('room', res.room.code);
      window.history.replaceState({}, '', url.toString());
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleFillBotsNow = async () => {
    if (!onlineRoom || !isOnlineHost) return;
    setOnlineBusy(true);
    try {
      const filled = fillOpenSeatsWithBots(onlineRoom.seats, onlineRoom.botFillMode);
      await updateRoomByHost(onlineRoom.code, { seats: filled });
      sound.playClick();
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleCycleOnlineSeatBotModule = async (seatIdx: number) => {
    if (!onlineRoom || !isOnlineHost) return;
    const updated = onlineRoom.seats.map((seat) => {
      if (seat.seatIndex !== seatIdx || !seat.isBot) return seat;
      const curIdx = BOT_MODULE_LIST.indexOf(seat.botModule ?? 'random');
      const nextMod = BOT_MODULE_LIST[(curIdx + 1) % BOT_MODULE_LIST.length];
      return { ...seat, botModule: nextMod };
    });
    await updateRoomByHost(onlineRoom.code, { seats: updated });
    sound.playClick();
  };

  const handleStartOnlineMatch = async () => {
    if (!onlineRoom || !isOnlineHost) return;
    setOnlineBusy(true);
    try {
      hostActionLockRef.current = '';
      accuseCountsRef.current = {};
      botMemoryRef.current = {};
      await onlineStartRound(onlineRoom, 1);
    } catch (err) {
      setOnlineError(err instanceof Error ? err.message : 'Failed to start match.');
    } finally {
      setOnlineBusy(false);
    }
  };

  const handleLeaveOnlineRoom = () => {
    setRoomCode(null);
    setOnlineRoom(null);
    setOnlineMessages([]);
    setChatOpen(false);
    setMySecret(null);
    setLocalPeekingOnline(false);
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
    if (userProfile) {
      fetchUserActiveRooms(userProfile.uid).then(setActiveRooms).catch(() => {});
    }
  };

  const handleOnlineNextRound = async () => {
    if (!onlineRoom || !isOnlineHost) return;
    hostActionLockRef.current = '';
    if (onlineRoom.roundNumber >= onlineRoom.totalRounds) {
      const sorted = [...onlineRoom.seats].sort((a, b) => b.totalScore - a.totalScore);
      const winner = sorted[0];
      await updateRoomByHost(onlineRoom.code, {
        status: 'finished',
        phase: 'match_over',
        activeSeatIndex: winner.seatIndex,
        speech: {
          seatIndex: winner.seatIndex,
          speakerName: winner.name,
          text: `${winner.name} wins with ${winner.totalScore.toLocaleString()} points!`,
          tone: 'success',
        },
      });
    } else {
      await onlineStartRound(onlineRoom, onlineRoom.roundNumber + 1);
    }
  };

  const handleOnlineAdvanceClick = async () => {
    if (!onlineRoom || !userProfile) return;
    sound.playPaperFlip();
    if (isOnlineHost) {
      await onlineAdvanceChain(onlineRoom);
    } else {
      await submitPlayerAction(onlineRoom.code, userProfile.uid, 'advance');
    }
  };

  // --- Shared Settings Handlers ---
  const handleChangePlayerCount = (count: number) => {
    sound.playClick();
    setSettings((prev) => {
      const defaults = buildDefaultPlayers(count);
      const nextPlayers = defaults.map((d, idx) =>
        prev.players[idx] ? { ...prev.players[idx], seatIndex: idx } : d
      );
      return { ...prev, playerCount: count, players: nextPlayers };
    });
  };

  const handleUpdateSettings = (patch: Partial<GameSettings>) => {
    sound.playClick();
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleUpdatePlayer = (
    index: number,
    patch: { name?: string; isHuman?: boolean; lookIndex?: number; botModule?: BotModuleId }
  ) => {
    setSettings((prev) => ({
      ...prev,
      players: prev.players.map((p, i) => (i === index ? { ...p, ...patch } : p)),
    }));
  };

  const handleRandomizeBotModules = () => {
    sound.playShuffle();
    setSettings((prev) => ({
      ...prev,
      players: prev.players.map((p) =>
        p.isHuman
          ? p
          : {
              ...p,
              botModule: BOT_MODULE_LIST[Math.floor(Math.random() * BOT_MODULE_LIST.length)],
            }
      ),
    }));
  };

  // --- Local Pass-and-Play / Bot Game Logic ---
  const findSeatByRole = useCallback(
    (states: PlayerRoundState[], roleId: RoleId): number =>
      states.findIndex((rs) => rs.roleId === roleId),
    []
  );

  const revealSeatRole = useCallback((seatIdx: number) => {
    setRoundStates((prev) =>
      prev.map((rs, i) => (i === seatIdx ? { ...rs, revealed: true } : rs))
    );
  }, []);

  const startLocalRound = useCallback(
    (roundIdx: number, activeSettings: GameSettings) => {
      clearTimers();
      const rolePool = shuffleArray(getRolesForPlayerCount(activeSettings.playerCount));
      const newStates: PlayerRoundState[] = activeSettings.players.map((player, idx) => {
        const roleId = rolePool[idx];
        return {
          playerId: player.id,
          seatIndex: idx,
          roleId,
          pointsOnChit: getRolePoints(roleId, activeSettings.pointPreset),
          revealed: false,
          peeked: false,
          tellStyle: pickTellForRoleAndModule(
            roleId,
            player.isHuman ? undefined : player.botModule ?? 'random'
          ),
          roundPoints: 0,
        };
      });

      setRoundNumber(roundIdx);
      setRoundStates(newStates);
      setActiveSeatIndex(-1);
      setAccuserSeatIndex(-1);
      setAccusedSeatIndex(-1);
      setChainTargetRole(null);
      setEliminatedSeatIndices([]);
      setSwapEvent(null);
      setLastJudgmentCorrect(null);
      setLastStolenAmount(0);
      setPendingPeekQueue(
        activeSettings.players.filter((p) => p.isHuman).map((p) => p.seatIndex)
      );

      if (activeSettings.playerCount >= 6 && activeSettings.extraRoleBehavior === 'reveal_chain') {
        const extraIds = getExtraRoleIds(activeSettings.playerCount);
        setExtraRevealQueue(
          extraIds.map((id) => newStates.findIndex((s) => s.roleId === id)).filter((i) => i >= 0)
        );
      } else {
        setExtraRevealQueue([]);
      }

      setSpeech({
        seatIndex: -1,
        speakerName: `Round ${roundIdx}`,
        text: 'Shaking & tossing the folded chits...',
        tone: 'royal',
      });
      setPhase('shuffle_toss');
      sound.playShuffle();
      schedule(() => sound.playTossBounce(0), 1080);
      schedule(() => sound.playTossBounce(0.11), 1080);
      schedule(() => sound.playTossBounce(0.2), 1080);

      schedule(() => {
        setPhase('draw');
        setSpeech({
          seatIndex: -1,
          speakerName: 'Draw Your Chit',
          text: 'Every player grabs one folded slip from the velvet cloth.',
          tone: 'neutral',
        });
        emitBotBanterLocal('draw', activeSettings.players, newStates, undefined, 0.72);
      }, 1550);
    },
    [clearTimers, emitBotBanterLocal, schedule]
  );

  const handleStartLocalMatch = () => {
    sound.playRoyalChime('king');
    const initTotals: Record<string, number> = {};
    settings.players.forEach((p) => {
      initTotals[p.id] = 0;
    });
    setTotals(initTotals);
    setHistory([]);
    setLocalMessages([]);
    accuseCountsRef.current = {};
    botMemoryRef.current = {};
    setShowScoreboard(false);
    setShowRules(false);
    setDockCollapsed(false);
    startLocalRound(1, settings);
  };

  const beginLocalKingReveal = useCallback(
    (states: PlayerRoundState[]) => {
      const kingIdx = findSeatByRole(states, 'king');
      if (kingIdx < 0) return;
      revealSeatRole(kingIdx);
      setActiveSeatIndex(kingIdx);
      setEliminatedSeatIndices([]);
      setPhase('king_reveal');
      sound.playRoyalChime('king');
      emitBurst(kingIdx, ROLE_DEFS.king.accentHex, 22);
      const hasQueen = states.some((s) => s.roleId === 'queen');
      const targetRole: RoleId | null = settings.swapOnWrongGuess
        ? hasQueen
          ? 'queen'
          : 'minister'
        : null;
      setChainTargetRole(targetRole);
      setSpeech({
        seatIndex: kingIdx,
        speakerName: settings.players[kingIdx].name,
        roleId: 'king',
        text: targetRole
          ? `“Who is my ${ROLE_DEFS[targetRole].englishName}?”`
          : hasQueen
            ? '“Who is my Queen?”'
            : '“Who is my Minister?”',
        subtext: targetRole
          ? settings.players[kingIdx].isHuman
            ? 'Choose a seated player — wrong guess swaps places!'
            : `${settings.players[kingIdx].name} is guessing...`
          : 'Raja reveals first and starts the chain.',
        tone: targetRole ? 'alert' : 'royal',
      });
    },
    [emitBurst, findSeatByRole, revealSeatRole, settings.players, settings.swapOnWrongGuess]
  );

  const handleLocalDrawChits = () => {
    sound.playPaperFlip();
    const humans = settings.players.filter((p) => p.isHuman).map((p) => p.seatIndex);
    if (humans.length === 0) {
      beginLocalKingReveal(roundStates);
      return;
    }
    setPendingPeekQueue(humans);
    if (humans.length === 1) {
      setActiveSeatIndex(humans[0]);
      setPhase('peek_view');
      setSpeech({
        seatIndex: humans[0],
        speakerName: settings.players[humans[0]].name,
        text: 'Peek at your secret chit without showing anyone.',
        tone: 'neutral',
      });
    } else {
      setActiveSeatIndex(humans[0]);
      setPhase('peek_handoff');
      setSpeech({
        seatIndex: humans[0],
        speakerName: settings.players[humans[0]].name,
        text: `Pass the screen to ${settings.players[humans[0]].name}.`,
        tone: 'neutral',
      });
    }
  };

  const handleFinishLocalPeek = () => {
    sound.playClick();
    const current = pendingPeekQueue[0];
    setRoundStates((prev) =>
      prev.map((rs, i) => (i === current ? { ...rs, peeked: true } : rs))
    );
    const remaining = pendingPeekQueue.slice(1);
    setPendingPeekQueue(remaining);
    if (remaining.length > 0) {
      setActiveSeatIndex(remaining[0]);
      setPhase('peek_handoff');
    } else {
      beginLocalKingReveal(roundStates);
    }
  };

  const resolveLocalAccusation = useCallback(
    (accuserIdx: number, accusedIdx: number, statesSnapshot: PlayerRoundState[]) => {
      clearTimers();
      setAccuserSeatIndex(accuserIdx);
      setAccusedSeatIndex(accusedIdx);
      accuseCountsRef.current[accusedIdx] = (accuseCountsRef.current[accusedIdx] ?? 0) + 1;
      sound.playSuspensePulse();

      const thiefIdx = findSeatByRole(statesSnapshot, 'thief');
      const policeIdx = findSeatByRole(statesSnapshot, 'police');
      const wasCorrect = accusedIdx === thiefIdx;
      const stolenAmount = wasCorrect ? 0 : statesSnapshot[accuserIdx].pointsOnChit;
      botMemoryRef.current = updateBotMemoryRound(
        botMemoryRef.current,
        thiefIdx,
        accusedIdx,
        wasCorrect,
        statesSnapshot.length
      );

      const updatedStates: PlayerRoundState[] = statesSnapshot.map((rs, idx) => {
        if (wasCorrect) {
          return { ...rs, revealed: true, roundPoints: rs.pointsOnChit, stolenFrom: false, stolePoints: false };
        }
        if (idx === accuserIdx) {
          return { ...rs, revealed: true, roundPoints: 0, stolenFrom: true, stolePoints: false };
        }
        if (idx === thiefIdx) {
          return { ...rs, revealed: true, roundPoints: stolenAmount, stolenFrom: false, stolePoints: true };
        }
        return { ...rs, revealed: true, roundPoints: rs.pointsOnChit, stolenFrom: false, stolePoints: false };
      });

      setRoundStates(updatedStates);
      setLastJudgmentCorrect(wasCorrect);
      setLastStolenAmount(stolenAmount);
      setPhase('judgment_reveal');

      const accuserName = settings.players[accuserIdx].name;
      const accusedName = settings.players[accusedIdx].name;
      const thiefName = settings.players[thiefIdx].name;

      if (wasCorrect) {
        sound.playCaughtFanfare();
        emitBurst(accusedIdx, '#39b88a', 40);
        setSpeech({
          seatIndex: accuserIdx,
          speakerName: accuserName,
          text: `Caught! ${accusedName} is the Thief!`,
          subtext: `Everyone keeps their chit points. ${thiefName} scores 0.`,
          tone: 'success',
        });
      } else {
        sound.playTheftSting();
        emitBurst(thiefIdx, '#d94848', 42);
        setSpeech({
          seatIndex: thiefIdx,
          speakerName: thiefName,
          roleId: 'thief',
          text: `Escaped! ${accusedName} was innocent!`,
          subtext: `${thiefName} steals ${stolenAmount.toLocaleString()} points from ${accuserName}.`,
          tone: 'theft',
        });
      }

      const rolesByPlayer: Record<string, RoleId> = {};
      const pointsEarnedByPlayer: Record<string, number> = {};
      updatedStates.forEach((rs) => {
        rolesByPlayer[rs.playerId] = rs.roleId;
        pointsEarnedByPlayer[rs.playerId] = rs.roundPoints;
      });
      setHistory((prev) => [
        ...prev,
        {
          roundNumber,
          rolesByPlayer,
          pointsEarnedByPlayer,
          accuserId: settings.players[accuserIdx].id,
          accusedId: settings.players[accusedIdx].id,
          thiefId: settings.players[thiefIdx].id,
          policeId: settings.players[policeIdx].id,
          wasCorrect,
          stolenAmount,
        },
      ]);
      setTotals((prev) => {
        const next = { ...prev };
        updatedStates.forEach((rs) => {
          next[rs.playerId] = (next[rs.playerId] ?? 0) + rs.roundPoints;
        });
        return next;
      });

      emitBotBanterLocal(
        wasCorrect ? 'caught' : 'escaped',
        settings.players,
        updatedStates,
        thiefIdx,
        0.85
      );
      schedule(() => setPhase('round_summary'), 1900);
    },
    [clearTimers, emitBotBanterLocal, emitBurst, findSeatByRole, roundNumber, schedule, settings.players]
  );

  const enterLocalAccusation = useCallback(
    (accuserIdx: number, statesSnapshot: PlayerRoundState[]) => {
      setActiveSeatIndex(accuserIdx);
      setAccuserSeatIndex(accuserIdx);
      setAccusedSeatIndex(-1);
      setPhase('accusation');
      sound.playSuspensePulse();

      const accuserPlayer = settings.players[accuserIdx];
      const accuserRole = statesSnapshot[accuserIdx].roleId;
      const roleTitle = ROLE_DEFS[accuserRole].englishName;

      if (accuserPlayer.isHuman) {
        setSpeech({
          seatIndex: accuserIdx,
          speakerName: accuserPlayer.name,
          roleId: accuserRole,
          text: `${accuserPlayer.name} (${roleTitle}), click the suspected Thief!`,
          subtext: 'Watch micro-reactions before you point.',
          tone: 'alert',
        });
        emitBotBanterLocal('accusation', settings.players, statesSnapshot, undefined, 0.72);
      } else {
        const mod = accuserPlayer.botModule ?? 'random';
        setSpeech({
          seatIndex: accuserIdx,
          speakerName: accuserPlayer.name,
          roleId: accuserRole,
          text: `${accuserPlayer.name} (${BOT_MODULES[mod].shortLabel} AI) is reading the room...`,
          subtext: BOT_MODULES[mod].description,
          tone: 'alert',
        });
        emitBotBanterLocal('accusation', settings.players, statesSnapshot, undefined, 0.55);
        const candidates = statesSnapshot
          .map((rs, idx) => ({
            seatIndex: idx,
            tellStyle: rs.tellStyle,
            recentAccuseCount: accuseCountsRef.current[idx] ?? 0,
          }))
          .filter((c) => !statesSnapshot[c.seatIndex].revealed && c.seatIndex !== accuserIdx);
        schedule(() => {
          const picked = chooseBotAccusation(mod, candidates, botMemoryRef.current);
          if (picked >= 0) resolveLocalAccusation(accuserIdx, picked, statesSnapshot);
        }, 1650);
      }
    },
    [emitBotBanterLocal, resolveLocalAccusation, schedule, settings.players]
  );

  const resolveLocalChainGuess = useCallback(
    (callerIdx: number, pickedIdx: number, targetRole: RoleId, statesSnapshot: PlayerRoundState[]) => {
      clearTimers();
      const callerState = statesSnapshot[callerIdx];
      const pickedState = statesSnapshot[pickedIdx];
      if (!callerState || !pickedState) return;
      const callerName = settings.players[callerIdx].name;
      const pickedName = settings.players[pickedIdx].name;
      const targetDef = ROLE_DEFS[targetRole];
      const callerDef = ROLE_DEFS[callerState.roleId];

      if (pickedState.roleId === targetRole) {
        // RIGHT GUESS! Reveal target role and move chain forward
        const nextStates = statesSnapshot.map((rs, i) =>
          i === pickedIdx ? { ...rs, revealed: true } : rs
        );
        setRoundStates(nextStates);
        setEliminatedSeatIndices([]);
        setActiveSeatIndex(pickedIdx);
        sound.playRoyalChime(targetRole === 'queen' ? 'queen' : targetRole === 'minister' ? 'minister' : 'police');
        emitBurst(pickedIdx, targetDef.accentHex, 26);

        if (targetRole === 'queen') {
          setPhase('queen_reveal');
          const hasExtras = extraRevealQueue.length > 0;
          setChainTargetRole(hasExtras ? null : 'minister');
          setSpeech({
            seatIndex: pickedIdx,
            speakerName: pickedName,
            roleId: 'queen',
            text: `Right! ${pickedName} is the Queen!`,
            subtext: hasExtras
              ? 'Reveal extra roles next.'
              : `${pickedName} now guesses the Minister — wrong guess swaps places!`,
            tone: 'success',
          });
          return;
        }
        if (targetRole === 'minister') {
          const isDirect = settings.ruleVariant === 'direct' || settings.playerCount === 4;
          setPhase('minister_reveal');
          setChainTargetRole(isDirect ? null : 'police');
          setSpeech({
            seatIndex: pickedIdx,
            speakerName: pickedName,
            roleId: 'minister',
            text: `Right! ${pickedName} is the Minister!`,
            subtext: isDirect
              ? `${pickedName} will now accuse the Thief!`
              : `${pickedName} now guesses the Police — wrong guess swaps places!`,
            tone: 'success',
          });
          if (isDirect) {
            schedule(() => enterLocalAccusation(pickedIdx, nextStates), 1250);
          }
          return;
        }
        if (targetRole === 'police') {
          setPhase('police_reveal');
          setChainTargetRole(null);
          setSpeech({
            seatIndex: pickedIdx,
            speakerName: pickedName,
            roleId: 'police',
            text: `Right! ${pickedName} is the Police!`,
            subtext: `${pickedName} will now catch the Thief!`,
            tone: 'success',
          });
          schedule(() => enterLocalAccusation(pickedIdx, nextStates), 1250);
        }
        return;
      }

      // WRONG GUESS! Both players SWAP roles & places!
      botMemoryRef.current = updateBotMemorySwap(botMemoryRef.current, callerIdx, pickedIdx);
      const swappedStates = statesSnapshot.map((rs, i) => {
        if (i === callerIdx) {
          return {
            ...rs,
            roleId: pickedState.roleId,
            pointsOnChit: pickedState.pointsOnChit,
            revealed: false,
          };
        }
        if (i === pickedIdx) {
          return {
            ...rs,
            roleId: callerState.roleId,
            pointsOnChit: callerState.pointsOnChit,
            revealed: true,
          };
        }
        return rs;
      });
      setRoundStates(swappedStates);
      setActiveSeatIndex(pickedIdx);
      setEliminatedSeatIndices((prev) => (prev.includes(callerIdx) ? prev : [...prev, callerIdx]));
      swapIdRef.current += 1;
      setSwapEvent({
        id: swapIdRef.current,
        fromSeat: callerIdx,
        toSeat: pickedIdx,
        roleId: callerState.roleId,
      });
      sound.playSwap();
      setSpeech({
        seatIndex: pickedIdx,
        speakerName: pickedName,
        roleId: callerState.roleId,
        text: `Wrong! ${callerName} & ${pickedName} swapped!`,
        subtext: `${pickedName} is now ${callerDef.englishName} and guesses the ${targetDef.englishName}!`,
        tone: 'theft',
      });
      emitBotBanterLocal('swap', settings.players, swappedStates, pickedIdx, 0.78);
    },
    [
      clearTimers,
      emitBotBanterLocal,
      emitBurst,
      enterLocalAccusation,
      extraRevealQueue.length,
      schedule,
      settings.playerCount,
      settings.players,
      settings.ruleVariant,
    ]
  );

  // Auto-drive BOT guesses during local Guess & Swap chain!
  useEffect(() => {
    if (appMode !== 'local' || !chainTargetRole) return;
    if (!['king_reveal', 'queen_reveal', 'minister_reveal'].includes(phase)) return;
    if (activeSeatIndex < 0) return;
    const callerPlayer = settings.players[activeSeatIndex];
    if (!callerPlayer || callerPlayer.isHuman) return;

    const candidates = roundStates
      .map((rs, idx) => ({ seatIndex: idx, tellStyle: rs.tellStyle }))
      .filter(
        (c) =>
          c.seatIndex !== activeSeatIndex &&
          !roundStates[c.seatIndex]?.revealed &&
          !eliminatedSeatIndices.includes(c.seatIndex)
      );
    if (candidates.length === 0) return;

    const id = schedule(() => {
      const picked = chooseBotChainGuess(
        callerPlayer.botModule ?? 'random',
        chainTargetRole,
        candidates,
        botMemoryRef.current
      );
      if (picked >= 0) {
        resolveLocalChainGuess(activeSeatIndex, picked, chainTargetRole, roundStates);
      }
    }, 1500);
    return () => window.clearTimeout(id);
  }, [
    activeSeatIndex,
    appMode,
    chainTargetRole,
    eliminatedSeatIndices,
    phase,
    resolveLocalChainGuess,
    roundStates,
    schedule,
    settings.players,
  ]);

  const handleLocalAdvanceChain = () => {
    sound.playPaperFlip();
    if (phase === 'king_reveal') {
      const queenIdx = findSeatByRole(roundStates, 'queen');
      if (queenIdx >= 0) {
        revealSeatRole(queenIdx);
        setActiveSeatIndex(queenIdx);
        setPhase('queen_reveal');
        sound.playRoyalChime('queen');
        emitBurst(queenIdx, ROLE_DEFS.queen.accentHex, 20);
        setSpeech({
          seatIndex: queenIdx,
          speakerName: settings.players[queenIdx].name,
          roleId: 'queen',
          text: '“I am your Queen! Who is my Minister?”',
          tone: 'royal',
        });
        return;
      }
      const ministerIdx = findSeatByRole(roundStates, 'minister');
      if (ministerIdx >= 0) {
        revealSeatRole(ministerIdx);
        setActiveSeatIndex(ministerIdx);
        setPhase('minister_reveal');
        sound.playRoyalChime('minister');
        emitBurst(ministerIdx, ROLE_DEFS.minister.accentHex, 18);
        setSpeech({
          seatIndex: ministerIdx,
          speakerName: settings.players[ministerIdx].name,
          roleId: 'minister',
          text:
            settings.ruleVariant === 'direct' || settings.playerCount === 4
              ? '“I am the Minister! I will catch the Thief!”'
              : '“Who is my Police?”',
          tone: 'royal',
        });
      }
      return;
    }
    if (phase === 'queen_reveal' || phase === 'extra_reveal') {
      if (extraRevealQueue.length > 0) {
        const nextSeat = extraRevealQueue[0];
        setExtraRevealQueue(extraRevealQueue.slice(1));
        revealSeatRole(nextSeat);
        setActiveSeatIndex(nextSeat);
        setPhase('extra_reveal');
        sound.playRoyalChime('extra');
        const rId = roundStates[nextSeat].roleId;
        emitBurst(nextSeat, ROLE_DEFS[rId].accentHex, 14);
        setSpeech({
          seatIndex: nextSeat,
          speakerName: settings.players[nextSeat].name,
          roleId: rId,
          text: `“I am the ${ROLE_DEFS[rId].englishName}!”`,
          tone: 'royal',
        });
        return;
      }
      const ministerIdx = findSeatByRole(roundStates, 'minister');
      if (ministerIdx >= 0) {
        const isDirect = settings.ruleVariant === 'direct' || settings.playerCount === 4;
        const nextTarget: RoleId | null = settings.swapOnWrongGuess && !isDirect ? 'police' : null;
        revealSeatRole(ministerIdx);
        setActiveSeatIndex(ministerIdx);
        setPhase('minister_reveal');
        setEliminatedSeatIndices([]);
        setChainTargetRole(nextTarget);
        sound.playRoyalChime('minister');
        emitBurst(ministerIdx, ROLE_DEFS.minister.accentHex, 18);
        setSpeech({
          seatIndex: ministerIdx,
          speakerName: settings.players[ministerIdx].name,
          roleId: 'minister',
          text: isDirect
            ? '“I am your Minister! Time to unmask the Thief.”'
            : '“I am your Minister! Who is my Police?”',
          subtext: nextTarget ? 'Choose a seated player — wrong guess swaps places!' : undefined,
          tone: nextTarget ? 'alert' : 'royal',
        });
      }
      return;
    }
    if (phase === 'minister_reveal') {
      const ministerIdx = findSeatByRole(roundStates, 'minister');
      if ((settings.ruleVariant === 'direct' || settings.playerCount === 4) && ministerIdx >= 0) {
        enterLocalAccusation(ministerIdx, roundStates);
        return;
      }
      const policeIdx = findSeatByRole(roundStates, 'police');
      if (policeIdx >= 0) {
        revealSeatRole(policeIdx);
        setActiveSeatIndex(policeIdx);
        setPhase('police_reveal');
        sound.playRoyalChime('police');
        emitBurst(policeIdx, ROLE_DEFS.police.accentHex, 18);
        setSpeech({
          seatIndex: policeIdx,
          speakerName: settings.players[policeIdx].name,
          roleId: 'police',
          text: '“I am the Police! Who is hiding as the Thief?”',
          tone: 'royal',
        });
      }
      return;
    }
    if (phase === 'police_reveal') {
      const policeIdx = findSeatByRole(roundStates, 'police');
      if (policeIdx >= 0) enterLocalAccusation(policeIdx, roundStates);
    }
  };

  const handleLocalNextRound = () => {
    sound.playClick();
    if (roundNumber >= settings.totalRounds) {
      const ranked = [...settings.players].sort((a, b) => (totals[b.id] ?? 0) - (totals[a.id] ?? 0));
      const winner = ranked[0];
      saveMatchSummary({
        id: `${Date.now()}`,
        dateIso: new Date().toISOString(),
        playerCount: settings.playerCount,
        totalRounds: settings.totalRounds,
        winnerName: winner.name,
        winnerScore: totals[winner.id] ?? 0,
        standings: ranked.map((p) => ({ name: p.name, score: totals[p.id] ?? 0 })),
      });
      setSavedMatches(loadMatchHistory());
      setActiveSeatIndex(winner.seatIndex);
      setPhase('match_over');
      sound.playCaughtFanfare();
      emitBurst(winner.seatIndex, '#f5ca60', 55);
      return;
    }
    startLocalRound(roundNumber + 1, settings);
  };

  // --- Unified 3D Stage Props (Maps BOTH Online Room and Local Mode cleanly!) ---
  const inOnlineMatch = appMode === 'online' && Boolean(onlineRoom && onlineRoom.status !== 'lobby');

  const stagePlayers: PlayerConfig[] = useMemo(() => {
    if (appMode === 'online' && onlineRoom) {
      return onlineRoom.seats.map((s) => ({
        id: s.uid || `seat_${s.seatIndex}`,
        seatIndex: s.seatIndex,
        name: s.isEmpty ? `Seat ${s.seatIndex + 1}` : s.name,
        isHuman: !s.isBot && !s.isEmpty,
        lookIndex: s.lookIndex,
        botModule: s.botModule ?? undefined,
        uid: s.uid,
        isBot: s.isBot,
      }));
    }
    return settings.players;
  }, [appMode, onlineRoom, settings.players]);

  const stageRoundStates: PlayerRoundState[] = useMemo(() => {
    if (appMode === 'online' && onlineRoom) {
      return onlineRoom.seats.map((s) => {
        const rev = onlineRoom.revealedRoles[String(s.seatIndex)];
        const isMySeat = s.seatIndex === myOnlineSeatIndex && mySecret;
        return {
          playerId: s.uid || `seat_${s.seatIndex}`,
          seatIndex: s.seatIndex,
          roleId: rev ? rev.roleId : isMySeat ? mySecret.roleId : 'thief',
          pointsOnChit: rev ? rev.pointsOnChit : isMySeat ? mySecret.pointsOnChit : 0,
          revealed: Boolean(rev),
          peeked: false,
          tellStyle: onlineRoom.tellsBySeat[String(s.seatIndex)] ?? 'calm',
          roundPoints: rev?.roundPoints ?? 0,
          stolenFrom: rev?.stolenFrom,
          stolePoints: rev?.stolePoints,
        };
      });
    }
    return roundStates;
  }, [appMode, myOnlineSeatIndex, mySecret, onlineRoom, roundStates]);

  const stagePhase: GamePhase = inOnlineMatch
    ? localPeekingOnline
      ? 'peek_view'
      : onlineRoom!.phase
    : appMode === 'online'
      ? 'lobby'
      : phase;

  const stageActiveSeat = inOnlineMatch
    ? localPeekingOnline
      ? myOnlineSeatIndex
      : onlineRoom!.activeSeatIndex
    : activeSeatIndex;
  const stageAccuserSeat = inOnlineMatch ? onlineRoom!.accuserSeatIndex : accuserSeatIndex;
  const stageAccusedSeat = inOnlineMatch ? onlineRoom!.accusedSeatIndex : accusedSeatIndex;
  const stageJudgmentCorrect = inOnlineMatch
    ? (onlineRoom!.lastJudgmentCorrect ?? null)
    : lastJudgmentCorrect;
  const stageRoundNum = inOnlineMatch ? onlineRoom!.roundNumber : roundNumber;
  const stageTotalRounds = inOnlineMatch ? onlineRoom!.totalRounds : settings.totalRounds;
  const stageSpeech = inOnlineMatch ? (onlineRoom!.speech ?? null) : speech;

  const stageTotals: Record<string, number> = useMemo(() => {
    if (appMode === 'online' && onlineRoom) {
      const m: Record<string, number> = {};
      onlineRoom.seats.forEach((s) => {
        m[s.uid || `seat_${s.seatIndex}`] = s.totalScore;
      });
      return m;
    }
    return totals;
  }, [appMode, onlineRoom, totals]);

  const stageHistory: RoundRecord[] = useMemo(() => {
    if (appMode === 'online' && onlineRoom) {
      return onlineRounds.map((r) => {
        const rolesByPlayer: Record<string, RoleId> = {};
        const pointsEarnedByPlayer: Record<string, number> = {};
        r.results.forEach((res) => {
          const id = onlineRoom.seats[res.seatIndex]?.uid || `seat_${res.seatIndex}`;
          rolesByPlayer[id] = res.roleId;
          pointsEarnedByPlayer[id] = res.roundPoints;
        });
        return {
          roundNumber: r.roundNumber,
          rolesByPlayer,
          pointsEarnedByPlayer,
          accuserId: onlineRoom.seats[r.accuserSeatIndex]?.uid || `seat_${r.accuserSeatIndex}`,
          accusedId: onlineRoom.seats[r.accusedSeatIndex]?.uid || `seat_${r.accusedSeatIndex}`,
          thiefId: onlineRoom.seats[r.thiefSeatIndex]?.uid || `seat_${r.thiefSeatIndex}`,
          policeId: '',
          wasCorrect: r.wasCorrect,
          stolenAmount: r.stolenAmount,
        };
      });
    }
    return history;
  }, [appMode, onlineRoom, onlineRounds, history]);

  const stageChainTargetRole: RoleId | null = inOnlineMatch
    ? (onlineRoom!.chainTargetRole ?? null)
    : chainTargetRole;
  const stageEliminatedSeats: number[] = inOnlineMatch
    ? (onlineRoom!.eliminatedSeatIndices ?? [])
    : eliminatedSeatIndices;
  const stageSwapEvent: SwapEvent | null = inOnlineMatch
    ? (onlineRoom!.swapEvent ?? null)
    : swapEvent;

  const isChainGuessPhase =
    stageChainTargetRole !== null &&
    ['king_reveal', 'queen_reveal', 'minister_reveal'].includes(stagePhase);

  const isMyChainGuessTurn = inOnlineMatch
    ? isChainGuessPhase && onlineRoom!.activeSeatIndex === myOnlineSeatIndex
    : isChainGuessPhase &&
      activeSeatIndex >= 0 &&
      Boolean(settings.players[activeSeatIndex]?.isHuman);

  const isMyAccusationTurn = inOnlineMatch
    ? onlineRoom!.phase === 'accusation' && onlineRoom!.accuserSeatIndex === myOnlineSeatIndex
    : phase === 'accusation' &&
      accuserSeatIndex >= 0 &&
      Boolean(settings.players[accuserSeatIndex]?.isHuman);

  const isMyPickTurn = isMyAccusationTurn || isMyChainGuessTurn;

  const selectableSeatIndices = useMemo(() => {
    if (!isMyPickTurn) return [];
    return stageRoundStates
      .map((rs, idx) => ({ rs, idx }))
      .filter(({ rs, idx }) => {
        if (rs.revealed) return false;
        if (isMyAccusationTurn) return idx !== stageAccuserSeat;
        return idx !== stageActiveSeat && !stageEliminatedSeats.includes(idx);
      })
      .map(({ idx }) => idx);
  }, [
    isMyAccusationTurn,
    isMyPickTurn,
    stageAccuserSeat,
    stageActiveSeat,
    stageEliminatedSeats,
    stageRoundStates,
  ]);

  const handleSeatClick = useCallback(
    (seatIdx: number) => {
      if (!isMyPickTurn || !selectableSeatIndices.includes(seatIdx)) return;
      if (isMyChainGuessTurn && stageChainTargetRole) {
        if (inOnlineMatch && onlineRoom && userProfile) {
          sound.playClick();
          if (isOnlineHost) {
            onlineResolveChainGuess(
              onlineRoom,
              onlineRoom.activeSeatIndex,
              seatIdx,
              stageChainTargetRole
            ).catch(console.error);
          } else {
            submitPlayerAction(onlineRoom.code, userProfile.uid, 'guess', seatIdx).catch(
              console.error
            );
          }
        } else {
          resolveLocalChainGuess(activeSeatIndex, seatIdx, stageChainTargetRole, roundStates);
        }
        return;
      }

      if (inOnlineMatch && onlineRoom && userProfile) {
        sound.playSuspensePulse();
        if (isOnlineHost) {
          onlineResolveAccusation(onlineRoom, onlineRoom.accuserSeatIndex, seatIdx).catch(
            console.error
          );
        } else {
          submitPlayerAction(onlineRoom.code, userProfile.uid, 'accuse', seatIdx).catch(
            console.error
          );
        }
      } else {
        resolveLocalAccusation(accuserSeatIndex, seatIdx, roundStates);
      }
    },
    [
      accuserSeatIndex,
      activeSeatIndex,
      inOnlineMatch,
      isMyChainGuessTurn,
      isMyPickTurn,
      isOnlineHost,
      onlineResolveAccusation,
      onlineResolveChainGuess,
      onlineRoom,
      resolveLocalAccusation,
      resolveLocalChainGuess,
      roundStates,
      selectableSeatIndices,
      stageChainTargetRole,
      userProfile,
    ]
  );

  const winnerSeatIndex = useMemo(() => {
    if (stagePhase !== 'match_over') return -1;
    let bestIdx = 0;
    let bestScore = -Infinity;
    stagePlayers.forEach((p, idx) => {
      const sc = stageTotals[p.id] ?? 0;
      if (sc > bestScore) {
        bestScore = sc;
        bestIdx = idx;
      }
    });
    return bestIdx;
  }, [stagePhase, stagePlayers, stageTotals]);

  const rankedStandings = useMemo(
    () => [...stagePlayers].sort((a, b) => (stageTotals[b.id] ?? 0) - (stageTotals[a.id] ?? 0)),
    [stagePlayers, stageTotals]
  );

  const activePeekRole = inOnlineMatch
    ? mySecret
      ? { roleId: mySecret.roleId, pointsOnChit: mySecret.pointsOnChit, name: userProfile?.displayName || 'You' }
      : null
    : phase === 'peek_view' && activeSeatIndex >= 0 && roundStates[activeSeatIndex]
      ? {
          roleId: roundStates[activeSeatIndex].roleId,
          pointsOnChit: roundStates[activeSeatIndex].pointsOnChit,
          name: settings.players[activeSeatIndex].name,
        }
      : null;

  const showOnlineAdvanceButton =
    inOnlineMatch &&
    !stageChainTargetRole &&
    (isOnlineHost || onlineRoom!.activeSeatIndex === myOnlineSeatIndex) &&
    ['draw', 'king_reveal', 'queen_reveal', 'extra_reveal', 'minister_reveal', 'police_reveal'].includes(
      onlineRoom!.phase
    );

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#120e16]">
      {/* Isolated Full-Viewport 3D Stage */}
      {!webglUnavailable ? (
        <RoyalTableStage
          players={stagePlayers}
          roundStates={stageRoundStates}
          phase={stagePhase}
          pointPreset={inOnlineMatch ? onlineRoom!.pointPreset : settings.pointPreset}
          activeSeatIndex={stageActiveSeat}
          accuserSeatIndex={stageAccuserSeat}
          accusedSeatIndex={stageAccusedSeat}
          winnerSeatIndex={winnerSeatIndex}
          cameraPreset={cameraPreset}
          cameraResetSignal={cameraResetSignal}
          selectableSeatIndices={selectableSeatIndices}
          eliminatedSeatIndices={stageEliminatedSeats}
          swapEvent={stageSwapEvent}
          burstRequest={burstRequest}
          lastJudgmentCorrect={stageJudgmentCorrect}
          onSeatClick={handleSeatClick}
          onAnchorsUpdate={setAnchors}
          onWebGLUnavailable={() => setWebglUnavailable(true)}
        />
      ) : (
        <div className="fixed inset-0 flex items-center justify-center bg-[#18111e] text-[#c8bca6] text-sm p-6 text-center">
          3D WebGL is unavailable in this browser. Enable hardware acceleration to view the royal parlor table.
        </div>
      )}

      {/* Projected 3D Seat Nameplates */}
      {stagePhase !== 'lobby' && (
        <div className="fixed inset-0 z-10 pointer-events-none overflow-hidden">
          {anchors.map((anchor) => {
            if (!anchor.visible) return null;
            const player = stagePlayers[anchor.seatIndex];
            const rs = stageRoundStates[anchor.seatIndex];
            if (!player) return null;
            const isSelectable = selectableSeatIndices.includes(anchor.seatIndex);
            const isActive = stageActiveSeat === anchor.seatIndex;
            const isMe = inOnlineMatch && anchor.seatIndex === myOnlineSeatIndex;
            const showRole = Boolean(rs?.revealed);
            const roleDef = rs ? ROLE_DEFS[rs.roleId] : null;
            const botMod = player.botModule ? BOT_MODULES[player.botModule] : null;
            const tellLabel =
              stagePhase === 'accusation' && rs && !rs.revealed && anchor.seatIndex !== stageAccuserSeat
                ? rs.tellStyle === 'nervous'
                  ? 'Nervous'
                  : rs.tellStyle === 'shifty'
                    ? 'Glancing'
                    : rs.tellStyle === 'confident'
                      ? 'Composed'
                      : 'Steady'
                : null;

            return (
              <div
                key={player.id}
                style={{
                  transform: `translate(${Math.round(anchor.x)}px, ${Math.round(anchor.y)}px) translate(-50%, -100%)`,
                }}
                className="absolute left-0 top-0 flex flex-col items-center"
              >
                <div
                  className={`px-2.5 py-1 rounded-md border text-[11px] leading-tight whitespace-nowrap shadow-md transition-colors ${
                    isSelectable
                      ? 'bg-[#2a1a12]/95 border-[#f0a254] text-[#fff1d4]'
                      : isMe || isActive
                        ? 'bg-[#221828]/95 border-[#ecc372] text-[#f5efe2]'
                        : 'bg-[#140f19]/88 border-[#d4a24c]/25 text-[#e6dac6]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold">
                    <span className="truncate max-w-[100px]">
                      {player.name}
                      {isMe ? ' (You)' : ''}
                    </span>
                    <span className="font-mono tabular-nums text-[#d4a24c]">
                      {(stageTotals[player.id] ?? 0).toLocaleString()}
                    </span>
                  </div>
                  {showRole && roleDef && (
                    <div
                      className="flex items-center justify-center gap-1 mt-0.5 text-[10px] font-semibold"
                      style={{ color: roleDef.accentHex }}
                    >
                      <RoleGlyph roleId={rs!.roleId} size={11} />
                      <span>{roleDef.englishName}</span>
                      {(stagePhase === 'judgment_reveal' || stagePhase === 'round_summary') && (
                        <span className="font-mono tabular-nums text-[#f5efe2]">
                          {rs!.stolePoints
                            ? `(+${rs!.roundPoints} stolen)`
                            : rs!.stolenFrom
                              ? '(0 lost)'
                              : `(+${rs!.roundPoints})`}
                        </span>
                      )}
                    </div>
                  )}
                  {!showRole && isChainGuessPhase && stageEliminatedSeats.includes(anchor.seatIndex) && stageChainTargetRole && (
                    <div className="text-[10px] text-[#9aa5b1] text-center mt-0.5">
                      Not {ROLE_DEFS[stageChainTargetRole].englishName}
                    </div>
                  )}
                  {!showRole && isChainGuessPhase && isSelectable && stageChainTargetRole && (
                    <div className="text-[10px] font-semibold text-[#f3bd6f] text-center mt-0.5">
                      Guess {ROLE_DEFS[stageChainTargetRole].englishName}?
                    </div>
                  )}
                  {!showRole && botMod && !tellLabel && !(isChainGuessPhase && (isSelectable || stageEliminatedSeats.includes(anchor.seatIndex))) && (
                    <div className="text-[10px] text-center mt-0.5" style={{ color: botMod.accentHex }}>
                      {botMod.shortLabel} AI
                    </div>
                  )}
                  {!showRole && tellLabel && (
                    <div className="text-[10px] text-[#e5ba7d] text-center mt-0.5">
                      {tellLabel} {isSelectable ? '· Click' : ''}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Top Bar During Active Play */}
      {stagePhase !== 'lobby' && (
        <header className="fixed top-0 left-0 right-0 z-20 flex items-center justify-between gap-4 px-5 py-3 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-lg bg-[#140f19]/88 border border-[#d4a24c]/28">
            <span className="font-display text-sm sm:text-base font-bold text-[#f5efe2] whitespace-nowrap">
              {inOnlineMatch ? (onlineRoom?.groupName || 'Royal Chits') : settings.groupName}
            </span>
            <span className="text-[#6d6152]" aria-hidden="true">·</span>
            <span className="text-xs font-mono tabular-nums text-[#ecc372] whitespace-nowrap">
              Round {stageRoundNum}/{stageTotalRounds}
            </span>
            {inOnlineMatch && onlineRoom && (
              <>
                <span className="text-[#6d6152] hidden sm:inline" aria-hidden="true">·</span>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(onlineRoom.code).catch(() => {});
                    setCopiedCode(true);
                    window.setTimeout(() => setCopiedCode(false), 1500);
                  }}
                  title="Copy room code"
                  className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono text-[#c8bca6] hover:text-[#f5efe2] cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3 h-3 text-[#5cd1a5]" /> : <Copy className="w-3 h-3" />}
                  {onlineRoom.code}
                </button>
              </>
            )}
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              onClick={() => setShowScoreboard(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#140f19]/88 border border-[#d4a24c]/28 text-xs font-medium text-[#f0e5d0] hover:border-[#d4a24c]/65 transition-colors cursor-pointer"
            >
              <Trophy className="w-3.5 h-3.5 text-[#d4a24c]" />
              <span className="hidden sm:inline">Scores</span>
            </button>
            <button
              onClick={() => setShowLeaderboard(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#140f19]/88 border border-[#d4a24c]/28 text-xs font-medium text-[#f0e5d0] hover:border-[#d4a24c]/65 transition-colors cursor-pointer"
            >
              <Award className="w-3.5 h-3.5 text-[#d4a24c]" />
              <span className="hidden sm:inline">Ranks</span>
            </button>
            <button
              onClick={() => setShowRules(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#140f19]/88 border border-[#d4a24c]/28 text-xs font-medium text-[#f0e5d0] hover:border-[#d4a24c]/65 transition-colors cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#d4a24c]" />
              <span className="hidden sm:inline">Rules</span>
            </button>
            <button
              onClick={() => handleUpdateSettings({ soundEnabled: !settings.soundEnabled })}
              aria-label={settings.soundEnabled ? 'Mute sound' : 'Unmute sound'}
              className="p-2 rounded-lg bg-[#140f19]/88 border border-[#d4a24c]/28 text-[#f0e5d0] hover:border-[#d4a24c]/65 transition-colors cursor-pointer"
            >
              {settings.soundEnabled ? (
                <Volume2 className="w-4 h-4 text-[#d4a24c]" />
              ) : (
                <VolumeX className="w-4 h-4 text-[#9f9380]" />
              )}
            </button>
            <button
              onClick={() => {
                if (inOnlineMatch) {
                  handleLeaveOnlineRoom();
                } else {
                  clearTimers();
                  setPhase('lobby');
                  setSpeech(null);
                  setRoundStates([]);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#140f19]/88 border border-[#d4a24c]/28 text-xs font-medium text-[#f0e5d0] hover:border-[#d4a24c]/65 transition-colors cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-[#c4b7a0]" />
              <span className="hidden sm:inline">{inOnlineMatch ? 'Exit' : 'Setup'}</span>
            </button>
          </div>
        </header>
      )}

      {/* Dramatic Speech Callout Banner */}
      {stagePhase !== 'lobby' &&
        stageSpeech &&
        stagePhase !== 'round_summary' &&
        stagePhase !== 'match_over' && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none max-w-[92vw] w-fit">
            <div
              className={`px-5 py-2.5 rounded-lg border text-center shadow-xl ${
                stageSpeech.tone === 'success'
                  ? 'bg-[#11241d]/92 border-[#39b88a]/65'
                  : stageSpeech.tone === 'theft'
                    ? 'bg-[#2a1216]/92 border-[#d9534f]/65'
                    : stageSpeech.tone === 'alert'
                      ? 'bg-[#221a12]/92 border-[#e8a84a]/65'
                      : 'bg-[#17111e]/92 border-[#d4a24c]/40'
              }`}
            >
              <div className="flex items-center justify-center gap-2 text-sm sm:text-base font-display font-bold text-[#f7f0e0]">
                {stageSpeech.roleId && (
                  <span style={{ color: ROLE_DEFS[stageSpeech.roleId].accentHex }}>
                    <RoleGlyph roleId={stageSpeech.roleId} size={17} />
                  </span>
                )}
                <span>{stageSpeech.text}</span>
              </div>
              {stageSpeech.subtext && (
                <div className="text-[11px] sm:text-xs text-[#cbbda4] mt-0.5">
                  {stageSpeech.subtext}
                </div>
              )}
            </div>
          </div>
        )}

      {/* Lobbies: Online Rooms vs Local Table */}
      {!showGroupCreator && appMode === 'online' && (!onlineRoom || onlineRoom.status === 'lobby') && (
        <OnlineRoomModal
          authReady={authReady}
          userProfile={userProfile}
          settings={settings}
          room={onlineRoom}
          activeRooms={activeRooms}
          joinCodeInput={joinCodeInput}
          busy={authBusy || onlineBusy}
          error={onlineError}
          onChangeJoinCode={setJoinCodeInput}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSwitchToLocal={() => {
            setAppMode('local');
            setPhase('lobby');
          }}
          onOpenGroupCreator={() => {
            setOnlineError('');
            setShowGroupCreator(true);
          }}
          onChangeCount={handleChangePlayerCount}
          onUpdateSettings={handleUpdateSettings}
          onCreateRoom={handleCreateOnlineRoom}
          onJoinRoom={handleJoinOnlineRoom}
          onFillBotsNow={handleFillBotsNow}
          onCycleSeatBotModule={handleCycleOnlineSeatBotModule}
          onStartOnlineMatch={handleStartOnlineMatch}
          onLeaveRoom={handleLeaveOnlineRoom}
          onOpenRules={() => setShowRules(true)}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
        />
      )}

      {!showGroupCreator && appMode === 'local' && phase === 'lobby' && (
        <LobbyModal
          settings={settings}
          onChangeCount={handleChangePlayerCount}
          onUpdateSettings={handleUpdateSettings}
          onUpdatePlayer={handleUpdatePlayer}
          onRandomizeBotModules={handleRandomizeBotModules}
          onStartMatch={handleStartLocalMatch}
          onOpenGroupCreator={() => setShowGroupCreator(true)}
          onSwitchToOnline={() => setAppMode('online')}
          onOpenRules={() => setShowRules(true)}
          onOpenLeaderboard={() => setShowLeaderboard(true)}
        />
      )}

      {/* Separate Dedicated Group Creator Page */}
      {showGroupCreator && (
        <GroupCreatorPage
          mode={appMode}
          settings={settings}
          busy={onlineBusy}
          error={onlineError}
          onChangeCount={handleChangePlayerCount}
          onUpdateSettings={handleUpdateSettings}
          onUpdatePlayer={handleUpdatePlayer}
          onRandomizeBotModules={handleRandomizeBotModules}
          onConfirmAndReturn={() => {
            if (appMode === 'online') {
              handleCreateOnlineRoom();
            } else {
              sound.playClick();
              setShowGroupCreator(false);
            }
          }}
          onBackToLobby={() => {
            setOnlineError('');
            setShowGroupCreator(false);
          }}
        />
      )}

      {/* Local Pass-and-Play Handoff Curtain */}
      {appMode === 'local' && phase === 'peek_handoff' && activeSeatIndex >= 0 && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#100b14]/88">
          <div className="w-full max-w-[400px] rounded-xl border border-[#d4a24c]/40 bg-[#181120] p-6 text-center shadow-2xl">
            <EyeOff className="w-9 h-9 text-[#d4a24c] mx-auto mb-3" />
            <h2 className="font-display text-2xl font-bold text-[#f5efe2]">
              Pass to {settings.players[activeSeatIndex].name}
            </h2>
            <p className="text-sm text-[#c4b7a0] mt-2 leading-relaxed">
              Everyone else look away before revealing your folded chit.
            </p>
            <button
              onClick={() => {
                sound.playPaperFlip();
                setPhase('peek_view');
              }}
              className="mt-6 w-full py-3 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-sm transition-colors cursor-pointer"
            >
              I am {settings.players[activeSeatIndex].name} — Peek Chit
            </button>
          </div>
        </div>
      )}

      {/* Private Secret Chit Peek Card (Works in BOTH Online & Local!) */}
      {(phase === 'peek_view' || localPeekingOnline) && activePeekRole && (
        <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/50 pointer-events-auto">
          <div className="w-full max-w-[330px] rounded-xl border-2 border-[#d4a24c] bg-[#f7efda] text-[#231711] p-6 text-center shadow-2xl">
            <div className="text-[11px] font-semibold uppercase tracking-widest text-[#82663c]">
              {activePeekRole.name} · Secret Chit
            </div>
            <div
              className="mx-auto mt-4 w-16 h-16 rounded-full flex items-center justify-center border-2"
              style={{
                borderColor: ROLE_DEFS[activePeekRole.roleId].accentHex,
                color: ROLE_DEFS[activePeekRole.roleId].accentHex,
                backgroundColor: `${ROLE_DEFS[activePeekRole.roleId].accentHex}18`,
              }}
            >
              <RoleGlyph roleId={activePeekRole.roleId} size={34} />
            </div>
            <h2 className="font-display text-3xl font-bold mt-3 tracking-wide text-[#241812]">
              {ROLE_DEFS[activePeekRole.roleId].englishName}
            </h2>
            <div
              className="text-sm font-semibold mt-0.5"
              style={{ color: ROLE_DEFS[activePeekRole.roleId].accentHex }}
            >
              {ROLE_DEFS[activePeekRole.roleId].traditionalName}
            </div>
            <div className="mt-3 font-mono tabular-nums text-2xl font-bold text-[#2b1f16]">
              {activePeekRole.pointsOnChit.toLocaleString()} pts
            </div>
            <p className="mt-2.5 text-xs text-[#5d4b37] leading-relaxed">
              {ROLE_DEFS[activePeekRole.roleId].description}
            </p>
            <button
              onClick={() => {
                if (inOnlineMatch) setLocalPeekingOnline(false);
                else handleFinishLocalPeek();
              }}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-[#241812] hover:bg-[#3a261c] text-[#f7efda] font-semibold text-sm transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              Hide Chit
            </button>
          </div>
        </div>
      )}

      {/* Round Summary Card */}
      {stagePhase === 'round_summary' && (
        <div className="fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 pointer-events-none">
          <div className="pointer-events-auto w-full max-w-[660px] rounded-xl border border-[#d4a24c]/40 bg-[#15101b]/95 p-5 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#d4a24c]/18">
              <div>
                <h2 className="font-display text-xl font-bold text-[#f5efe2]">
                  {stageJudgmentCorrect ? 'Thief Caught!' : 'Thief Escaped!'}
                </h2>
                <p className="text-xs text-[#c4b7a0] mt-0.5">
                  {stageJudgmentCorrect
                    ? 'Every player records the points written on their chit.'
                    : `Wrong guess! Thief stole ${(inOnlineMatch ? onlineRoom!.lastStolenAmount : lastStolenAmount).toLocaleString()} points.`}
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-[#ecc372]">
                Round {stageRoundNum} of {stageTotalRounds}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 my-4">
              {stageRoundStates.map((rs) => {
                const p = stagePlayers[rs.seatIndex];
                const def = ROLE_DEFS[rs.roleId];
                return (
                  <div
                    key={p.id}
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      rs.stolePoints
                        ? 'bg-[#2c1419] border-[#d9534f]/55'
                        : rs.stolenFrom
                          ? 'bg-[#241b17] border-[#9e7750]/45'
                          : 'bg-[#1d1524] border-[#d4a24c]/18'
                    }`}
                  >
                    <div className="font-semibold text-[#f5efe2] truncate">{p.name}</div>
                    <div className="flex items-center gap-1 mt-0.5" style={{ color: def.accentHex }}>
                      <RoleGlyph roleId={rs.roleId} size={11} />
                      <span>{def.englishName}</span>
                    </div>
                    <div className="flex items-baseline justify-between mt-1 font-mono tabular-nums">
                      <span
                        className={`font-semibold ${
                          rs.stolePoints
                            ? 'text-[#f07c76]'
                            : rs.roundPoints > 0
                              ? 'text-[#ecc372]'
                              : 'text-[#9e927f]'
                        }`}
                      >
                        +{rs.roundPoints.toLocaleString()}
                      </span>
                      <span className="text-[10px] text-[#9e927f]">
                        {(stageTotals[p.id] ?? 0).toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3">
              <button
                onClick={() => setShowScoreboard(true)}
                className="px-4 py-2 rounded-lg border border-[#d4a24c]/30 text-xs font-medium text-[#e6d7bd] hover:bg-white/5 transition-colors cursor-pointer"
              >
                Full Ledger
              </button>
              {(!inOnlineMatch || isOnlineHost) ? (
                <button
                  onClick={inOnlineMatch ? handleOnlineNextRound : handleLocalNextRound}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Shuffle className="w-4 h-4" />
                  {stageRoundNum >= stageTotalRounds ? 'View Final Winner' : 'Next Round'}
                </button>
              ) : (
                <span className="text-xs text-[#c8b58a]">Waiting for host to start next round...</span>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Match Over Overlay */}
      {stagePhase === 'match_over' && (
        <div className="fixed inset-x-0 bottom-20 z-30 flex justify-center px-4 pointer-events-none">
          <div className="pointer-events-auto w-full max-w-[520px] rounded-xl border border-[#ecc372]/55 bg-[#15101b]/95 p-6 text-center shadow-2xl">
            <Trophy className="w-10 h-10 text-[#ecc372] mx-auto mb-2" />
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#f5efe2]">
              {rankedStandings[0]?.name} Wins!
            </h2>
            <p className="text-sm font-mono tabular-nums text-[#ecc372] mt-1">
              {(stageTotals[rankedStandings[0]?.id] ?? 0).toLocaleString()} total points
            </p>
            <div className="my-4 divide-y divide-[#d4a24c]/14 border border-[#d4a24c]/20 rounded-lg overflow-hidden text-left text-xs">
              {rankedStandings.map((p, idx) => (
                <div
                  key={p.id}
                  className={`flex items-center justify-between px-4 py-2 ${
                    idx === 0 ? 'bg-[#d4a24c]/16 font-semibold' : 'bg-[#1c1424]'
                  }`}
                >
                  <span className="text-[#f5efe2]">
                    #{idx + 1} · {p.name}
                  </span>
                  <span className="font-mono tabular-nums text-[#ecc372]">
                    {(stageTotals[p.id] ?? 0).toLocaleString()} pts
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => {
                  if (inOnlineMatch) handleLeaveOnlineRoom();
                  else {
                    clearTimers();
                    setPhase('lobby');
                  }
                }}
                className="px-4 py-2.5 rounded-lg border border-[#d4a24c]/35 text-xs font-medium text-[#e6d7bd] hover:bg-white/5 transition-colors cursor-pointer"
              >
                {inOnlineMatch ? 'Back to Rooms' : 'Change Setup'}
              </button>
              {inOnlineMatch ? (
                <button
                  onClick={() => setShowLeaderboard(true)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-sm transition-colors cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  Global Ranks
                </button>
              ) : (
                <button
                  onClick={handleStartLocalMatch}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-sm transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Play Again
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Bottom Control Dock */}
      {stagePhase !== 'lobby' && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 ${
            dockCollapsed ? 'translate-y-[calc(100%-26px)]' : 'translate-y-0'
          }`}
        >
          <button
            onClick={() => setDockCollapsed((c) => !c)}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-t-md bg-[#16101c]/92 border border-b-0 border-[#d4a24c]/30 text-[11px] font-medium text-[#cbbda4] hover:text-[#f5efe2] cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                Show Controls
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                Hide Controls
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-[#15101b]/92 border border-[#d4a24c]/32 shadow-2xl max-w-[94vw]">
            {/* Online Private Peek Button (Available anytime during round!) */}
            {inOnlineMatch &&
              mySecret &&
              !onlineRoom!.revealedRoles[String(myOnlineSeatIndex)] &&
              onlineRoom!.phase !== 'shuffle_toss' && (
                <button
                  onClick={() => {
                    sound.playPaperFlip();
                    setLocalPeekingOnline(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#281e31] hover:bg-[#362843] border border-[#d4a24c]/40 text-xs font-semibold text-[#f5efe2] cursor-pointer whitespace-nowrap"
                >
                  <Eye className="w-3.5 h-3.5 text-[#d4a24c]" />
                  Peek My Chit
                </button>
              )}

            {/* Online Advance Chain Action */}
            {showOnlineAdvanceButton && (
              <button
                onClick={handleOnlineAdvanceClick}
                className="px-5 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                {onlineRoom!.phase === 'draw'
                  ? 'Start King Reveal'
                  : onlineRoom!.phase === 'king_reveal'
                    ? 'Next Reveal'
                    : onlineRoom!.phase === 'queen_reveal' || onlineRoom!.phase === 'extra_reveal'
                      ? 'Next Reveal'
                      : onlineRoom!.phase === 'minister_reveal'
                        ? onlineRoom!.ruleVariant === 'direct' || onlineRoom!.playerCount === 4
                          ? 'Begin Accusation'
                          : 'Call Police'
                        : 'Begin Accusation'}
              </button>
            )}

            {/* Local Mode Turn Actions */}
            {!inOnlineMatch && phase === 'draw' && (
              <button
                onClick={handleLocalDrawChits}
                className="px-5 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                Draw &amp; Peek Chits
              </button>
            )}
            {!inOnlineMatch &&
              !stageChainTargetRole &&
              ['king_reveal', 'queen_reveal', 'extra_reveal', 'minister_reveal', 'police_reveal'].includes(
                phase
              ) && (
                <button
                  onClick={handleLocalAdvanceChain}
                  className="px-5 py-2 rounded-lg bg-[#d4a24c] hover:bg-[#e5b55e] text-[#1a1109] font-semibold text-xs sm:text-sm transition-colors cursor-pointer whitespace-nowrap"
                >
                  {phase === 'police_reveal'
                    ? 'Begin Accusation'
                    : phase === 'minister_reveal'
                      ? settings.ruleVariant === 'direct' || settings.playerCount === 4
                        ? 'Begin Direct Accusation'
                        : 'Reveal Police (Sipahi)'
                      : 'Reveal Next Role'}
                </button>
              )}

            {/* Quick Guess / Accusation Target Buttons */}
            {isMyPickTurn && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-medium text-[#e5ba7d] mr-1">
                  {isMyChainGuessTurn && stageChainTargetRole
                    ? `Pick ${ROLE_DEFS[stageChainTargetRole].englishName}:`
                    : 'Accuse:'}
                </span>
                {selectableSeatIndices.map((idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSeatClick(idx)}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      isMyChainGuessTurn
                        ? 'bg-[#281e12] hover:bg-[#d4a24c] hover:text-[#1a1109] border-[#ecc372]/55 text-[#f9ebd4]'
                        : 'bg-[#2c1a16] hover:bg-[#a6362f] border-[#e08256]/55 text-[#f9ebd4]'
                    }`}
                  >
                    {stagePlayers[idx]?.name}
                  </button>
                ))}
              </div>
            )}

            {/* Camera Presets */}
            <div className="flex items-center gap-1 pl-2 border-l border-[#d4a24c]/22">
              <Camera className="w-3.5 h-3.5 text-[#a99b84] mr-0.5" />
              {(['tabletop', 'cinematic', 'overhead'] as CameraPreset[]).map((preset) => (
                <button
                  key={preset}
                  onClick={() => {
                    sound.playClick();
                    setCameraPreset(preset);
                    setCameraResetSignal((s) => s + 1);
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize transition-colors cursor-pointer whitespace-nowrap ${
                    cameraPreset === preset
                      ? 'bg-[#d4a24c]/28 text-[#f2cf84]'
                      : 'text-[#b8ac98] hover:text-[#f5efe2]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Parlor Bluff Chat & Emoji Drawer (Active Matches + Live Waiting Lobby) */}
      {(stagePhase !== 'lobby' || (appMode === 'online' && Boolean(onlineRoom))) && !showGroupCreator && (
        <ParlorChat
          isOpen={chatOpen}
          messages={appMode === 'online' && onlineRoom ? onlineMessages : localMessages}
          currentUserUid={
            appMode === 'online' && userProfile ? userProfile.uid : settings.players[0]?.id || 'p1'
          }
          unreadCount={unreadChatCount}
          disabled={appMode === 'online' && (!onlineRoom || !userProfile)}
          onToggleOpen={() => {
            setChatOpen((open) => {
              const next = !open;
              if (next) setUnreadChatCount(0);
              return next;
            });
          }}
          onSendMessage={(text) => {
            if (appMode === 'online' && onlineRoom && userProfile) {
              sendRoomChatMessage(
                onlineRoom.code,
                userProfile.uid,
                userProfile.displayName,
                myOnlineSeatIndex,
                text,
                false
              ).catch(console.error);
            } else {
              const sender = settings.players.find((p) => p.isHuman) || settings.players[0];
              setLocalMessages((prev) => [
                ...prev.slice(-59),
                {
                  id: `${Date.now()}_${Math.random()}`,
                  senderUid: sender.id,
                  senderName: sender.name,
                  seatIndex: sender.seatIndex,
                  isBot: false,
                  text,
                  createdAtMs: Date.now(),
                },
              ]);
              // Prompt a playful bot reply in local mode sometimes!
              const bots = settings.players.filter((p) => !p.isHuman);
              if (bots.length > 0 && Math.random() < 0.72) {
                const bot = bots[Math.floor(Math.random() * bots.length)];
                const rs = roundStates[bot.seatIndex];
                const ctx: BotChatContext =
                  phase === 'accusation' ? 'accusation' : chainTargetRole ? 'guess_turn' : 'draw';
                const line = generateBotChatLine(
                  bot.botModule ?? 'random',
                  rs?.roleId ?? null,
                  ctx,
                  sender.name
                );
                if (line) {
                  schedule(() => {
                    setLocalMessages((prev) => [
                      ...prev.slice(-59),
                      {
                        id: `${Date.now()}_bot_${Math.random()}`,
                        senderUid: bot.id,
                        senderName: bot.name,
                        seatIndex: bot.seatIndex,
                        isBot: true,
                        text: line,
                        createdAtMs: Date.now(),
                      },
                    ]);
                  }, 950 + Math.floor(Math.random() * 900));
                }
              }
            }
          }}
        />
      )}

      {/* Subtle Creator Portfolio Credit during active 3D play */}
      {stagePhase !== 'lobby' && !showGroupCreator && (
        <a
          href="https://karthikeyang.vercel.app"
          target="_blank"
          rel="noopener noreferrer"
          className="fixed bottom-3 left-4 z-20 text-[10px] text-[#a99b84]/85 hover:text-[#ecc372] transition-colors whitespace-nowrap"
        >
          Created by Karthikeyan G
        </a>
      )}

      {/* Modals */}
      {showScoreboard && (
        <ScoreboardModal
          players={stagePlayers}
          totals={stageTotals}
          history={stageHistory}
          savedMatches={savedMatches}
          onClose={() => setShowScoreboard(false)}
        />
      )}
      {showLeaderboard && (
        <LeaderboardModal
          currentUid={userProfile?.uid}
          onClose={() => setShowLeaderboard(false)}
        />
      )}
      {showRules && (
        <RulesModal
          pointPreset={inOnlineMatch ? onlineRoom!.pointPreset : settings.pointPreset}
          onClose={() => setShowRules(false)}
        />
      )}
    </div>
  );
}
