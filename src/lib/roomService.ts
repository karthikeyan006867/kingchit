import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { BOT_ROSTER_NAMES, BotModuleId, resolveBotModule } from '../game/botBrain';
import {
  ChatMessage,
  ExtraRoleBehavior,
  OnlineRoom,
  OnlineSeat,
  PointPresetId,
  RevealedRoleInfo,
  RoundLedgerEntry,
  RuleVariant,
  SeatSecretDoc,
  SpeechCallout,
  UserProfile,
} from '../game/types';
import { OperationType, db, handleFirestoreError } from './firebase';

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
  }
  return code;
}

export function normalizeRoomCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

// --- User Profile & Private PII Isolation ---

export async function syncUserProfile(user: User): Promise<UserProfile> {
  const pubPath = `users/${user.uid}`;
  const privPath = `users/${user.uid}/private/info`;
  const pubRef = doc(db, 'users', user.uid);
  const privRef = doc(db, 'users', user.uid, 'private', 'info');

  try {
    const snap = await getDoc(pubRef);
    let profile: UserProfile;

    if (snap.exists()) {
      const d = snap.data();
      profile = {
        uid: user.uid,
        displayName: String(d.displayName || user.displayName || 'Player').slice(0, 32),
        lookIndex: Number.isInteger(d.lookIndex) ? d.lookIndex : 0,
        wins: Number(d.wins) || 0,
        matchesPlayed: Number(d.matchesPlayed) || 0,
        totalPoints: Number(d.totalPoints) || 0,
      };
    } else {
      const cleanName = (user.displayName || user.email?.split('@')[0] || 'Royal Player')
        .trim()
        .slice(0, 24);
      profile = {
        uid: user.uid,
        displayName: cleanName || 'Player',
        lookIndex: Math.floor(Math.random() * 8),
        wins: 0,
        matchesPlayed: 0,
        totalPoints: 0,
      };
      await setDoc(pubRef, {
        ...profile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    // Keep email strictly isolated inside private subcollection
    await setDoc(
      privRef,
      {
        uid: user.uid,
        email: (user.email || '').slice(0, 200),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );

    return profile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `${pubPath} / ${privPath}`);
  }
}

export async function updateUserAppearance(
  uid: string,
  displayName: string,
  lookIndex: number
): Promise<void> {
  const safeName = displayName.trim().slice(0, 24) || 'Player';
  const safeLook = Math.max(0, Math.min(7, Math.floor(lookIndex)));
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      displayName: safeName,
      lookIndex: safeLook,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordMatchStatsAndLeaderboard(
  profile: UserProfile,
  earnedScore: number,
  didWin: boolean
): Promise<UserProfile> {
  const next: UserProfile = {
    ...profile,
    wins: profile.wins + (didWin ? 1 : 0),
    matchesPlayed: profile.matchesPlayed + 1,
    totalPoints: profile.totalPoints + Math.max(0, Math.floor(earnedScore)),
  };
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', profile.uid), {
      displayName: next.displayName,
      lookIndex: next.lookIndex,
      wins: next.wins,
      matchesPlayed: next.matchesPlayed,
      totalPoints: next.totalPoints,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'leaderboard', profile.uid), {
      uid: next.uid,
      displayName: next.displayName,
      lookIndex: next.lookIndex,
      wins: next.wins,
      matchesPlayed: next.matchesPlayed,
      totalPoints: next.totalPoints,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return next;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${profile.uid}`);
  }
}

export async function fetchGlobalLeaderboard(maxRows = 20): Promise<UserProfile[]> {
  const path = 'leaderboard';
  try {
    const q = query(collection(db, path), orderBy('totalPoints', 'desc'), limit(maxRows));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid),
        displayName: String(data.displayName || 'Player'),
        lookIndex: Number(data.lookIndex) || 0,
        wins: Number(data.wins) || 0,
        matchesPlayed: Number(data.matchesPlayed) || 0,
        totalPoints: Number(data.totalPoints) || 0,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchUserActiveRooms(uid: string): Promise<OnlineRoom[]> {
  const path = 'rooms';
  try {
    const q = query(
      collection(db, path),
      where('memberUids', 'array-contains', uid),
      limit(12)
    );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as OnlineRoom)
      .filter((r) => r.status !== 'finished');
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// --- Room Creation, Joining, Bot Backfill ---

export interface CreateRoomOptions {
  groupName: string;
  playerCount: number;
  totalRounds: number;
  pointPreset: PointPresetId;
  ruleVariant: RuleVariant;
  swapOnWrongGuess: boolean;
  extraRoleBehavior: ExtraRoleBehavior;
  botFillMode: BotModuleId;
}

export async function createOnlineRoom(
  host: UserProfile,
  opts: CreateRoomOptions
): Promise<string> {
  const code = generateRoomCode();
  const count = Math.max(4, Math.min(8, Math.floor(opts.playerCount)));
  const seats: OnlineSeat[] = [];

  for (let i = 0; i < count; i++) {
    if (i === 0) {
      seats.push({
        seatIndex: 0,
        isEmpty: false,
        isBot: false,
        botModule: null,
        uid: host.uid,
        name: host.displayName.slice(0, 16),
        lookIndex: host.lookIndex,
        totalScore: 0,
      });
    } else {
      seats.push({
        seatIndex: i,
        isEmpty: true,
        isBot: false,
        botModule: null,
        uid: null,
        name: `Open Seat ${i + 1}`,
        lookIndex: i % 8,
        totalScore: 0,
      });
    }
  }

  const cleanGroupName = opts.groupName.trim().slice(0, 32) || `${host.displayName}'s Group`.slice(0, 32);
  const roomPayload = {
    code,
    groupName: cleanGroupName,
    hostUid: host.uid,
    status: 'lobby',
    phase: 'lobby',
    playerCount: count,
    totalRounds: [3, 5, 10, 15].includes(opts.totalRounds) ? opts.totalRounds : 10,
    pointPreset: opts.pointPreset,
    ruleVariant: opts.ruleVariant,
    swapOnWrongGuess: opts.swapOnWrongGuess,
    extraRoleBehavior: opts.extraRoleBehavior,
    botFillMode: opts.botFillMode,
    roundNumber: 0,
    activeSeatIndex: -1,
    accuserSeatIndex: -1,
    accusedSeatIndex: -1,
    chainTargetRole: null,
    eliminatedSeatIndices: [],
    swapEvent: null,
    lastJudgmentCorrect: null,
    lastStolenAmount: 0,
    memberUids: [host.uid],
    seats,
    revealedRoles: {},
    extraRevealQueue: [],
    tellsBySeat: {},
    speech: null,
    pendingAccusedSeatIndex: -1,
    pendingActionType: 'none',
    pendingActionByUid: null,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'rooms', code), roomPayload);
    return code;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `rooms/${code}`);
  }
}

export async function joinOnlineRoom(
  rawCode: string,
  user: UserProfile
): Promise<{ room: OnlineRoom; seatIndex: number }> {
  const code = normalizeRoomCode(rawCode);
  if (code.length !== 6) {
    throw new Error('Please enter a valid 6-character room code.');
  }
  const ref = doc(db, 'rooms', code);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      throw new Error(`Room "${code}" was not found.`);
    }
    const room = snap.data() as OnlineRoom;

    // Already seated in this room?
    const existingSeat = room.seats.findIndex((s) => s.uid === user.uid);
    if (existingSeat >= 0) {
      return { room, seatIndex: existingSeat };
    }
    if (room.status !== 'lobby') {
      throw new Error('That match has already started.');
    }

    // Find first open seat (or take over a bot seat if lobby still open!)
    let openIdx = room.seats.findIndex((s) => s.isEmpty);
    if (openIdx < 0) {
      openIdx = room.seats.findIndex((s) => s.isBot);
    }
    if (openIdx < 0) {
      throw new Error('This room is already full.');
    }

    const updatedSeats = room.seats.map((s, idx) =>
      idx === openIdx
        ? {
            seatIndex: idx,
            isEmpty: false,
            isBot: false,
            botModule: null,
            uid: user.uid,
            name: user.displayName.slice(0, 16),
            lookIndex: user.lookIndex,
            totalScore: 0,
          }
        : s
    );
    const updatedMembers = room.memberUids.includes(user.uid)
      ? room.memberUids
      : [...room.memberUids, user.uid];

    await updateDoc(ref, {
      memberUids: updatedMembers,
      seats: updatedSeats,
      updatedAt: serverTimestamp(),
    });

    return {
      room: { ...room, memberUids: updatedMembers, seats: updatedSeats },
      seatIndex: openIdx,
    };
  } catch (error) {
    if (error instanceof Error && !error.message.toLowerCase().includes('permission')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `rooms/${code}`);
  }
}

export function fillOpenSeatsWithBots(
  seats: OnlineSeat[],
  botFillMode: BotModuleId
): OnlineSeat[] {
  let botCounter = 0;
  return seats.map((seat) => {
    if (!seat.isEmpty) return seat;
    const assignedModule = resolveBotModule(botFillMode);
    const botName = BOT_ROSTER_NAMES[(seat.seatIndex + botCounter) % BOT_ROSTER_NAMES.length];
    botCounter += 1;
    return {
      ...seat,
      isEmpty: false,
      isBot: true,
      botModule: assignedModule,
      uid: null,
      name: botName,
    };
  });
}

export async function updateRoomByHost(
  code: string,
  patch: Partial<Omit<OnlineRoom, 'code' | 'hostUid'>>
): Promise<void> {
  const path = `rooms/${code}`;
  try {
    await updateDoc(doc(db, 'rooms', code), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function dealSecretsForRound(
  code: string,
  hostUid: string,
  roundNumber: number,
  seats: OnlineSeat[],
  secrets: Array<{ seatIndex: number; roleId: SeatSecretDoc['roleId']; pointsOnChit: number }>,
  roomPatch: Partial<OnlineRoom>
): Promise<void> {
  const batch = writeBatch(db);
  secrets.forEach((sec) => {
    const seat = seats[sec.seatIndex];
    const ownerUid = seat?.uid || hostUid;
    batch.set(doc(db, 'rooms', code, 'secrets', `seat_${sec.seatIndex}`), {
      ownerUid,
      seatIndex: sec.seatIndex,
      roleId: sec.roleId,
      pointsOnChit: sec.pointsOnChit,
      roundNumber,
      revealed: false,
      updatedAt: serverTimestamp(),
    });
  });
  batch.update(doc(db, 'rooms', code), {
    ...roomPatch,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${code}/secrets`);
  }
}

export async function fetchAllSecretsAsHost(code: string): Promise<SeatSecretDoc[]> {
  const path = `rooms/${code}/secrets`;
  try {
    const snap = await getDocs(collection(db, 'rooms', code, 'secrets'));
    return snap.docs.map((d) => d.data() as SeatSecretDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchMySecret(
  code: string,
  seatIndex: number
): Promise<SeatSecretDoc | null> {
  const path = `rooms/${code}/secrets/seat_${seatIndex}`;
  try {
    const snap = await getDoc(doc(db, 'rooms', code, 'secrets', `seat_${seatIndex}`));
    if (!snap.exists()) return null;
    return snap.data() as SeatSecretDoc;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function revealSeatAndUpdateRoom(
  code: string,
  seatIndex: number,
  revealedInfo: RevealedRoleInfo,
  revealedRolesNext: Record<string, RevealedRoleInfo>,
  roomPatch: Partial<OnlineRoom>
): Promise<void> {
  const batch = writeBatch(db);
  batch.update(doc(db, 'rooms', code, 'secrets', `seat_${seatIndex}`), {
    revealed: true,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'rooms', code), {
    ...roomPatch,
    revealedRoles: revealedRolesNext,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${code}`);
  }
}

export async function swapSeatsAndUpdateRoom(
  code: string,
  seatA: number,
  secA: SeatSecretDoc,
  seatB: number,
  secB: SeatSecretDoc,
  revealedRolesNext: Record<string, RevealedRoleInfo>,
  roomPatch: Partial<OnlineRoom>
): Promise<void> {
  // Atomically swap secret role & point chits between the two players while keeping each seat's ownerUid intact
  const batch = writeBatch(db);
  batch.update(doc(db, 'rooms', code, 'secrets', `seat_${seatA}`), {
    roleId: secB.roleId,
    pointsOnChit: secB.pointsOnChit,
    revealed: false,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'rooms', code, 'secrets', `seat_${seatB}`), {
    roleId: secA.roleId,
    pointsOnChit: secA.pointsOnChit,
    revealed: true,
    updatedAt: serverTimestamp(),
  });
  batch.update(doc(db, 'rooms', code), {
    ...roomPatch,
    revealedRoles: revealedRolesNext,
    pendingAccusedSeatIndex: -1,
    pendingActionType: 'none',
    pendingActionByUid: null,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${code}/secrets`);
  }
}

export async function commitJudgmentAndLedger(
  code: string,
  ledger: RoundLedgerEntry,
  updatedSeats: OnlineSeat[],
  revealedRolesNext: Record<string, RevealedRoleInfo>,
  speech: SpeechCallout
): Promise<void> {
  const batch = writeBatch(db);
  ledger.results.forEach((res) => {
    batch.update(doc(db, 'rooms', code, 'secrets', `seat_${res.seatIndex}`), {
      revealed: true,
      updatedAt: serverTimestamp(),
    });
  });
  batch.set(doc(db, 'rooms', code, 'rounds', `round_${ledger.roundNumber}`), {
    roundNumber: ledger.roundNumber,
    accuserSeatIndex: ledger.accuserSeatIndex,
    accusedSeatIndex: ledger.accusedSeatIndex,
    thiefSeatIndex: ledger.thiefSeatIndex,
    wasCorrect: ledger.wasCorrect,
    stolenAmount: ledger.stolenAmount,
    results: ledger.results,
    createdAt: serverTimestamp(),
  });
  batch.update(doc(db, 'rooms', code), {
    phase: 'judgment_reveal',
    seats: updatedSeats,
    accuserSeatIndex: ledger.accuserSeatIndex,
    accusedSeatIndex: ledger.accusedSeatIndex,
    lastJudgmentCorrect: ledger.wasCorrect,
    lastStolenAmount: ledger.stolenAmount,
    revealedRoles: revealedRolesNext,
    pendingAccusedSeatIndex: -1,
    pendingActionType: 'none',
    pendingActionByUid: null,
    speech,
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `rooms/${code}/rounds`);
  }
}

export async function submitPlayerAction(
  code: string,
  uid: string,
  actionType: 'guess' | 'accuse' | 'advance',
  accusedSeatIndex = -1
): Promise<void> {
  const path = `rooms/${code}`;
  try {
    await updateDoc(doc(db, 'rooms', code), {
      pendingActionType: actionType,
      pendingAccusedSeatIndex: accusedSeatIndex,
      pendingActionByUid: uid,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeToRoom(
  code: string,
  onData: (room: OnlineRoom | null) => void,
  onError?: (err: Error) => void
): () => void {
  const path = `rooms/${code}`;
  return onSnapshot(
    doc(db, 'rooms', code),
    (snap) => {
      onData(snap.exists() ? (snap.data() as OnlineRoom) : null);
    },
    (error) => {
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeToRoomRounds(
  code: string,
  onData: (entries: RoundLedgerEntry[]) => void
): () => void {
  const path = `rooms/${code}/rounds`;
  const q = query(collection(db, path), orderBy('roundNumber', 'asc'), limit(20));
  return onSnapshot(
    q,
    (snap) => {
      onData(snap.docs.map((d) => d.data() as RoundLedgerEntry));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export function subscribeToMySecret(
  code: string,
  seatIndex: number,
  onData: (sec: SeatSecretDoc | null) => void
): () => void {
  const path = `rooms/${code}/secrets/seat_${seatIndex}`;
  return onSnapshot(
    doc(db, 'rooms', code, 'secrets', `seat_${seatIndex}`),
    (snap) => {
      onData(snap.exists() ? (snap.data() as SeatSecretDoc) : null);
    },
    (error) => {
      // Non-fatal if round hasn't dealt yet
      console.warn('Secret subscription warning:', path, error.message);
    }
  );
}

// --- Real-Time Parlor Bluff Chat ---

export async function sendRoomChatMessage(
  code: string,
  senderUid: string,
  senderName: string,
  seatIndex: number,
  text: string,
  isBot = false
): Promise<void> {
  const cleanText = text.trim().slice(0, 180);
  if (!cleanText) return;
  const cleanName = senderName.trim().slice(0, 32) || 'Player';
  const safeSeat = Math.max(-1, Math.min(7, Math.floor(seatIndex)));
  const path = `rooms/${code}/messages`;
  try {
    await addDoc(collection(db, 'rooms', code, 'messages'), {
      senderUid,
      senderName: cleanName,
      seatIndex: safeSeat,
      isBot: Boolean(isBot),
      text: cleanText,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeToRoomMessages(
  code: string,
  onData: (messages: ChatMessage[]) => void
): () => void {
  const path = `rooms/${code}/messages`;
  const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(60));
  return onSnapshot(
    q,
    (snap) => {
      const items: ChatMessage[] = snap.docs.map((d) => {
        const data = d.data();
        const ts = data.createdAt as { toMillis?: () => number } | null;
        return {
          id: d.id,
          senderUid: String(data.senderUid || ''),
          senderName: String(data.senderName || 'Player'),
          seatIndex: Number.isInteger(data.seatIndex) ? data.seatIndex : -1,
          isBot: Boolean(data.isBot),
          text: String(data.text || ''),
          createdAtMs: ts?.toMillis ? ts.toMillis() : Date.now(),
        };
      });
      onData(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}
