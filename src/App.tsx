import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { User } from 'firebase/auth';
import {
  Volume2,
  VolumeX,
  Swords,
  Users,
  Copy,
  Check,
  AlertCircle,
  Wallet,
  History,
  RotateCcw,
  Lock,
  LogOut,
  GraduationCap,
} from 'lucide-react';
import {
  BOSS_PROFILES,
  GAME_CONFIG,
  calculateQuestionScore,
  calculateSettlementFine,
  createBossSlumpAnswerPlan,
  generateAuthenticBossTaunt,
  generateMultiplayerTaunt,
  generateProtagonistOpponentTaunt,
  getRolePunishPresets,
  pickMatchQuestions,
  rollBossAnswerIndex,
  rollEffectiveBossAccuracy,
  type BossProfile,
  type BossRecordStats,
  type SettlementDetail,
  type TriviaQuestion,
} from './shared/gameData';
import type { ClientMessage, PublicRoomState, ServerMessage } from './shared/protocol';
import {
  DEFAULT_PROTAGONIST,
  PROTAGONIST_ROLES,
  STAGE_BG_IMAGE,
  getProtagonistById,
} from './clientAssets';
import {
  getCustomCharacterTextsOnly,
  loadAllAssetOverrides,
  persistAllAssetOverrides,
  resolveBossAccuracy,
  resolveBossAssetsWithOverrides,
  resolveCharacterTexts,
  resolveProtagonistWithOverrides,
  type AllAssetOverrides,
  type CharacterTextConfig,
  type GallerySlotKind,
  type SlotOverride,
} from './utils/customAssets';
import { QuizBattleArena, type ArenaFighter } from './components/QuizBattleArena';
import { PunishmentStage } from './components/PunishmentStage';
import { MatchSummaryView } from './components/MatchSummaryView';
import { RulesAndHostingGuide } from './components/RulesAndHostingGuide';
import { PunishmentGallery } from './components/PunishmentGallery';
import { PunishmentSummaryTable } from './components/PunishmentSummaryTable';
import { StartAuthScreen } from './components/StartAuthScreen';
import { AdminPortalModal } from './components/AdminPortalModal';
import { SheetConfirmModal, type SheetConfirmRequest } from './components/SheetConfirmModal';
import {
  type PlayerAccountRecord,
  type SheetConnectionInfo,
  type SheetMatchLogEntry,
  ACTIVE_ACCOUNT_STORAGE_KEY,
  LAST_USED_USERNAME_KEY,
  computeAggregateStats,
  computeHighestUnlockedStage,
  fetchRemoteSheetPlayers,
  loadLastSheetLink,
  loadLocalAccounts,
  mergePlayerLists,
  saveLocalAccounts,
  subscribeGoogleAuth,
  syncMatchLogToRemoteSheet,
  syncPlayerToRemoteSheet,
} from './utils/googleSheetsSync';
import { soundFX } from './utils/sound';

type NavTab = 'BOSS' | 'MULTIPLAYER' | 'RULES' | 'HISTORY' | 'GALLERY';

interface MatchRecord {
  id: string;
  timestamp: string;
  recordedAt?: string;
  mode: '關主挑戰' | '真人連線';
  opponentName: string;
  result: 'WIN' | 'LOSS' | 'TIE';
  bankruptPunished: boolean;
  isUltimatePunishment?: boolean;
  cashAfter: number;
  tauntComment: string;
}

interface BossMatchState {
  boss: BossProfile;
  opponentKind: 'BOSS' | 'PROTAGONIST';
  opponentCharacterId: string;
  opponentDisplayName: string;
  opponentDisplayTitle: string;
  currentQuestionAccuracy: number;
  phase: 'COUNTDOWN' | 'QUESTION' | 'REVEAL' | 'PUNISHMENT' | 'SUMMARY';
  questions: TriviaQuestion[];
  questionIndex: number;
  questionStartedAt: number;
  pot: number;
  youCash: number;
  youScore: number;
  youCorrectCount: number;
  youStreak: number;
  youMaxStreak: number;
  youAnsweredIndex: number | null;
  youAnsweredAt: number | null;
  youLastScoreDelta: number;
  bossCash: number;
  bossAnte: number;
  bossMaxCashRef: number;
  bossAnswerPlan: boolean[] | null;
  bossScore: number;
  bossCorrectCount: number;
  bossStreak: number;
  bossMaxStreak: number;
  bossAnsweredIndex: number | null;
  bossAnsweredAt: number | null;
  bossLastScoreDelta: number;
  revealData: {
    correctIndex: number;
    explanation: string;
  } | null;
  winnerId: 'you' | 'boss' | null;
  bankruptedId: 'you' | 'boss' | null;
  endReason: 'BANKRUPTCY' | 'POINTS' | 'TIE' | null;
  settlementDetail: SettlementDetail | null;
  punishHits: number;
  punishLog: string[];
  generatedTaunt: string;
}

const MULTIPLAYER_OPEN = false;
const STORAGE_KEY = 'quiz_bankrupt_profile_v5';

const DEFAULT_SOLO_HAND_LINES = [
  '掌心清脆落下「啪！」一聲，提醒對方連對不能斷！',
  '手掌力道十足地揮下，對方臉紅直喊不敢再答錯！',
  '又是一記響亮手掌拍擊，全場觀眾都聽得一清二楚！',
  '掌風呼嘯而過，分差被拉開的代價果然沉重！',
  '最後一掌乾淨俐落收尾，乖乖記住這份教訓吧！',
];

const EMPTY_STATS: BossRecordStats = {
  wins: 0,
  losses: 0,
  spankedBoss: 0,
  spankedByBoss: 0,
  ultimateSpankedBoss: 0,
  ultimateSpankedByBoss: 0,
};

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('BOSS');
  const [localAccounts, setLocalAccounts] = useState<PlayerAccountRecord[]>(() =>
    loadLocalAccounts(),
  );

  const [activeAccount, setActiveAccount] = useState<PlayerAccountRecord | null>(() => {
    try {
      const savedUser = localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY)?.trim()?.toLowerCase();
      if (!savedUser) return null;
      const accounts = loadLocalAccounts();
      return accounts.find((a) => a.username.toLowerCase() === savedUser) ?? null;
    } catch {
      return null;
    }
  });

  const [selectedProtagonistId, setSelectedProtagonistId] = useState<string>(() => {
    try {
      const savedUser = localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY)?.trim()?.toLowerCase();
      if (savedUser) {
        const accounts = loadLocalAccounts();
        const found = accounts.find((a) => a.username.toLowerCase() === savedUser);
        if (found?.selectedProtagonistId) {
          return getProtagonistById(found.selectedProtagonistId).id;
        }
      }
    } catch {}
    return DEFAULT_PROTAGONIST.id;
  });

  const [playerName, setPlayerName] = useState<string>(() => {
    try {
      const savedUser = localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY)?.trim()?.toLowerCase();
      if (savedUser) {
        const accounts = loadLocalAccounts();
        const found = accounts.find((a) => a.username.toLowerCase() === savedUser);
        if (found?.nickname?.trim()) {
          return found.nickname.trim();
        }
        if (found?.username) {
          return found.username;
        }
      }
    } catch {}
    return DEFAULT_PROTAGONIST.name;
  });

  const [cash, setCash] = useState<number>(() => {
    try {
      const savedUser = localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY)?.trim()?.toLowerCase();
      if (savedUser) {
        const accounts = loadLocalAccounts();
        const found = accounts.find((a) => a.username.toLowerCase() === savedUser);
        if (found && typeof found.cash === 'number' && Number.isFinite(found.cash)) {
          return Math.max(0, Math.round(found.cash));
        }
      }
    } catch {}
    return GAME_CONFIG.INITIAL_CASH;
  });

  const [bossCashMap, setBossCashMap] = useState<Record<string, number>>(() => {
    try {
      const savedUser = localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY)?.trim()?.toLowerCase();
      if (savedUser) {
        const accounts = loadLocalAccounts();
        const found = accounts.find((a) => a.username.toLowerCase() === savedUser);
        if (found?.bossCashMap) return found.bossCashMap;
      }
    } catch {}
    return {};
  });

  const [bossStats, setBossStats] = useState<Record<string, BossRecordStats>>(() => {
    try {
      const savedUser = localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY)?.trim()?.toLowerCase();
      if (savedUser) {
        const accounts = loadLocalAccounts();
        const found = accounts.find((a) => a.username.toLowerCase() === savedUser);
        if (found?.bossStats) return found.bossStats;
      }
    } catch {}
    return {};
  });

  const [mpStats, setMpStats] = useState<BossRecordStats>(EMPTY_STATS);

  const [history, setHistory] = useState<MatchRecord[]>(() => {
    try {
      const savedUser = localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY)?.trim()?.toLowerCase();
      if (savedUser) {
        const accounts = loadLocalAccounts();
        const found = accounts.find((a) => a.username.toLowerCase() === savedUser);
        if (found?.history) return found.history;
      }
    } catch {}
    return [];
  });

  const [galleryUnlocked, setGalleryUnlocked] = useState<boolean>(false);
  const [assetOverrides, setAssetOverrides] = useState<AllAssetOverrides>({});
  const [muted, setMuted] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [resetToast, setResetToast] = useState<boolean>(false);

  // Player account & Admin-only portal states
  const [adminPortalOpen, setAdminPortalOpen] = useState<boolean>(false);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [hasGoogleToken, setHasGoogleToken] = useState<boolean>(false);
  const [sheetInfo, setSheetInfo] = useState<SheetConnectionInfo | null>(() => loadLastSheetLink());
  const [sheetPlayers, setSheetPlayers] = useState<PlayerAccountRecord[]>([]);
  const [sheetMatchLogs, setSheetMatchLogs] = useState<SheetMatchLogEntry[]>([]);
  const [pendingSheetConfirm, setPendingSheetConfirm] = useState<SheetConfirmRequest | null>(null);
  const [confirmBusy, setConfirmBusy] = useState<boolean>(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const skipNextSaveRef = useRef<boolean>(false);
  const lastSyncedMatchSigRef = useRef<string>('');

  const resolvedProtagonists = PROTAGONIST_ROLES.map((role) =>
    resolveProtagonistWithOverrides(role, assetOverrides),
  );
  const resolvedDefaultProtagonist =
    resolvedProtagonists.find((r) => r.id === DEFAULT_PROTAGONIST.id) ?? resolvedProtagonists[0];
  const selectedProtagonist =
    resolvedProtagonists.find((r) => r.id === selectedProtagonistId) ?? resolvedDefaultProtagonist;

  const liveActiveAccount = useMemo<PlayerAccountRecord | null>(() => {
    if (!activeAccount) return null;
    const agg = computeAggregateStats(bossStats);
    return {
      ...activeAccount,
      nickname: playerName.trim() || activeAccount.nickname,
      selectedProtagonistId,
      cash,
      bossCashMap,
      bossStats,
      history: history.slice(0, 30),
      totalWins: agg.totalWins,
      totalLosses: agg.totalLosses,
      totalSpankedBoss: agg.totalSpankedBoss,
      totalSpankedByBoss: agg.totalSpankedByBoss,
      totalUltimateSpankedBoss: agg.totalUltimateSpankedBoss,
      totalUltimateSpankedByBoss: agg.totalUltimateSpankedByBoss,
      highestUnlockedStage: computeHighestUnlockedStage(bossStats),
    };
  }, [activeAccount, playerName, selectedProtagonistId, cash, bossCashMap, bossStats, history]);

  useEffect(() => {
    const unsubscribe = subscribeGoogleAuth((user, tokenOk) => {
      setGoogleUser(user);
      setHasGoogleToken(tokenOk);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    loadAllAssetOverrides().then((loaded) => {
      if (active) setAssetOverrides(loaded);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    fetchRemoteSheetPlayers()
      .then((remotePlayers) => {
        if (remotePlayers.length > 0) {
          setLocalAccounts((prev) => {
            const merged = mergePlayerLists(remotePlayers, prev);
            saveLocalAccounts(merged);
            return merged;
          });

          try {
            const savedUser = localStorage.getItem(ACTIVE_ACCOUNT_STORAGE_KEY)?.trim()?.toLowerCase();
            if (savedUser) {
              setActiveAccount((curr) => {
                if (curr) {
                  const remoteMatch = remotePlayers.find(
                    (p) => p.username.toLowerCase() === savedUser,
                  );
                  if (remoteMatch && remoteMatch.updatedAt > curr.updatedAt) {
                    return { ...curr, ...remoteMatch };
                  }
                  return curr;
                }
                const found = remotePlayers.find(
                  (p) => p.username.toLowerCase() === savedUser,
                );
                if (found) {
                  skipNextSaveRef.current = true;
                  setSelectedProtagonistId(getProtagonistById(found.selectedProtagonistId).id);
                  setPlayerName(found.nickname || found.username);
                  setCash(found.cash);
                  setBossCashMap(found.bossCashMap ?? {});
                  setBossStats(found.bossStats ?? {});
                  setHistory(found.history ?? []);
                  return found;
                }
                return null;
              });
            }
          } catch {}
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (activeAccount) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          selectedProtagonistId?: string;
          playerName?: string;
          cash?: number;
          bossCashMap?: Record<string, number>;
          bossStats?: Record<string, BossRecordStats>;
          mpStats?: BossRecordStats;
          history?: MatchRecord[];
        };
        if (parsed.selectedProtagonistId) {
          setSelectedProtagonistId(getProtagonistById(parsed.selectedProtagonistId).id);
        }
        if (parsed.playerName && parsed.playerName !== '美玲學妹') {
          setPlayerName(parsed.playerName);
        }
        if (typeof parsed.cash === 'number' && Number.isFinite(parsed.cash)) {
          setCash(Math.max(0, parsed.cash));
        }
        if (parsed.bossCashMap && typeof parsed.bossCashMap === 'object') {
          const sanitizedBossCash: Record<string, number> = {};
          for (const [id, val] of Object.entries(parsed.bossCashMap)) {
            if (typeof val === 'number' && Number.isFinite(val)) {
              sanitizedBossCash[id] = Math.max(0, Math.round(val));
            }
          }
          setBossCashMap(sanitizedBossCash);
        }
        if (parsed.bossStats && typeof parsed.bossStats === 'object') {
          setBossStats(parsed.bossStats);
        }
        if (parsed.mpStats && typeof parsed.mpStats === 'object') {
          setMpStats({
            wins: parsed.mpStats.wins ?? 0,
            losses: parsed.mpStats.losses ?? 0,
            spankedBoss: parsed.mpStats.spankedBoss ?? 0,
            spankedByBoss: parsed.mpStats.spankedByBoss ?? 0,
          });
        }
        if (Array.isArray(parsed.history)) setHistory(parsed.history.slice(0, 30));
      }
    } catch {
      // Ignore corrupt storage
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          selectedProtagonistId,
          playerName,
          cash,
          bossCashMap,
          bossStats,
          mpStats,
          history: history.slice(0, 30),
        }),
      );
    } catch {
      // Ignore quota issues
    }
  }, [selectedProtagonistId, playerName, cash, bossCashMap, bossStats, mpStats, history]);

  // Persist gameplay progress to the signed-in player's account & optional remote Sheet webhook
  useEffect(() => {
    if (!liveActiveAccount) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    const updatedRecord: PlayerAccountRecord = {
      ...liveActiveAccount,
      updatedAt: new Date().toISOString(),
    };
    setLocalAccounts((prev) => {
      const next = prev.map((acc) =>
        acc.username.toLowerCase() === updatedRecord.username.toLowerCase() ? updatedRecord : acc,
      );
      saveLocalAccounts(next);
      return next;
    });
    let matchTimer: ReturnType<typeof setTimeout> | undefined;
    const timer = setTimeout(() => {
      void syncPlayerToRemoteSheet(updatedRecord);
      const latestMatch = updatedRecord.history[0];
      if (latestMatch) {
        const sig = `${latestMatch.id}::${latestMatch.tauntComment}`;
        if (sig !== lastSyncedMatchSigRef.current) {
          lastSyncedMatchSigRef.current = sig;
          matchTimer = setTimeout(() => {
            void syncMatchLogToRemoteSheet(updatedRecord, latestMatch);
          }, 250);
        }
      }
    }, 500);
    return () => {
      clearTimeout(timer);
      if (matchTimer) clearTimeout(matchTimer);
    };
  }, [liveActiveAccount]);

  const [bossMatch, setBossMatch] = useState<BossMatchState | null>(null);
  const bossTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const bossRecordedRef = useRef<string | null>(null);
  const bossWinnerIdRef = useRef<'you' | 'boss' | null>(null);
  const recentQuestionIdsRef = useRef<string[]>([]);
  const assetOverridesRef = useRef<AllAssetOverrides>({});
  assetOverridesRef.current = assetOverrides;

  const wsRef = useRef<WebSocket | null>(null);
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [myClientId, setMyClientId] = useState<string | null>(null);
  const [onlineCount, setOnlineCount] = useState<number>(1);
  const [openRoomsCount, setOpenRoomsCount] = useState<number>(0);
  const [mpRoom, setMpRoom] = useState<PublicRoomState | null>(null);
  const [mpStake, setMpStake] = useState<number>(300);
  const [joinCodeInput, setJoinCodeInput] = useState<string>('');
  const [mpError, setMpError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const recordedMpMatchRef = useRef<string | null>(null);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const isQuestionActive = bossMatch?.phase === 'QUESTION' || mpRoom?.phase === 'QUESTION';
  useEffect(() => {
    if (!isQuestionActive) return;
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 80);
    return () => clearInterval(id);
  }, [isQuestionActive]);

  const clearBossTimers = useCallback(() => {
    for (const t of bossTimersRef.current) clearTimeout(t);
    bossTimersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearBossTimers();
  }, [clearBossTimers]);

  const appendHistoryRecord = useCallback((record: MatchRecord) => {
    setHistory((prev) => [record, ...prev].slice(0, 30));
  }, []);

  const updateHistoryTaunt = useCallback((recordId: string, tauntComment: string) => {
    const clean = tauntComment.trim();
    if (!clean) return;
    setHistory((prev) =>
      prev.map((item) => (item.id === recordId ? { ...item, tauntComment: clean } : item)),
    );
  }, []);

  const getRecordedBossCash = useCallback(
    (boss: BossProfile) => {
      const stored = bossCashMap[boss.id];
      return typeof stored === 'number' && Number.isFinite(stored)
        ? Math.max(0, stored)
        : boss.startingCash;
    },
    [bossCashMap],
  );

  const recordBossOutcomeStats = useCallback(
    (
      bossId: string,
      outcome: 'WIN' | 'LOSS' | 'TIE',
      bankruptPunished: boolean,
      isUltimatePunishment = false,
    ) => {
      if (outcome === 'TIE') return;
      setBossStats((prev) => {
        const cur = prev[bossId] ?? {
          wins: 0,
          losses: 0,
          spankedBoss: 0,
          spankedByBoss: 0,
          ultimateSpankedBoss: 0,
          ultimateSpankedByBoss: 0,
        };
        return {
          ...prev,
          [bossId]: {
            wins: cur.wins + (outcome === 'WIN' ? 1 : 0),
            losses: cur.losses + (outcome === 'LOSS' ? 1 : 0),
            spankedBoss: cur.spankedBoss + (outcome === 'WIN' && bankruptPunished ? 1 : 0),
            spankedByBoss: cur.spankedByBoss + (outcome === 'LOSS' && bankruptPunished ? 1 : 0),
            ultimateSpankedBoss:
              (cur.ultimateSpankedBoss ?? 0) +
              (outcome === 'WIN' && bankruptPunished && isUltimatePunishment ? 1 : 0),
            ultimateSpankedByBoss:
              (cur.ultimateSpankedByBoss ?? 0) +
              (outcome === 'LOSS' && bankruptPunished && isUltimatePunishment ? 1 : 0),
          },
        };
      });
    },
    [],
  );

  const scheduleBossQuestionTimers = useCallback(
    (matchSnapshot: BossMatchState) => {
      clearBossTimers();
      const q = matchSnapshot.questions[matchSnapshot.questionIndex];
      if (!q) return;

      const { minReactionMs, maxReactionMs } = matchSnapshot.boss;
      const accuracyForQuestion = matchSnapshot.currentQuestionAccuracy;
      const reactionMs =
        minReactionMs + Math.floor(Math.random() * Math.max(200, maxReactionMs - minReactionMs));

      const bossAnswerTimer = setTimeout(() => {
        setBossMatch((prev) => {
          if (!prev || prev.phase !== 'QUESTION' || prev.bossAnsweredIndex !== null) return prev;
          const curQ = prev.questions[prev.questionIndex];
          if (!curQ) return prev;

          const forcedCorrect = prev.bossAnswerPlan ? prev.bossAnswerPlan[prev.questionIndex] : null;
          const picksIndex = rollBossAnswerIndex(
            curQ.correctIndex,
            accuracyForQuestion,
            forcedCorrect,
          );
          return {
            ...prev,
            bossAnsweredIndex: picksIndex,
            bossAnsweredAt: Date.now(),
          };
        });
      }, reactionMs);

      const timeoutTimer = setTimeout(() => {
        setBossMatch((prev) => (prev ? { ...prev } : null));
      }, GAME_CONFIG.QUESTION_TIME_MS + 100);

      bossTimersRef.current.push(bossAnswerTimer, timeoutTimer);
    },
    [clearBossTimers],
  );

  useEffect(() => {
    if (!bossMatch || bossMatch.phase !== 'QUESTION') return;
    const elapsed = nowMs - bossMatch.questionStartedAt;
    const bothAnswered =
      bossMatch.youAnsweredIndex !== null && bossMatch.bossAnsweredIndex !== null;
    const timedOut = elapsed >= GAME_CONFIG.QUESTION_TIME_MS;

    if (!bothAnswered && !timedOut) return;

    clearBossTimers();
    const q = bossMatch.questions[bossMatch.questionIndex];
    if (!q) return;

    const youTimeout = bossMatch.youAnsweredIndex === null;
    const youCorrect = !youTimeout && bossMatch.youAnsweredIndex === q.correctIndex;
    const youElapsed =
      bossMatch.youAnsweredAt !== null
        ? bossMatch.youAnsweredAt - bossMatch.questionStartedAt
        : GAME_CONFIG.QUESTION_TIME_MS;
    const youRemaining = Math.max(0, GAME_CONFIG.QUESTION_TIME_MS - youElapsed);

    const nextYouCorrectCount = bossMatch.youCorrectCount + (youCorrect ? 1 : 0);
    const nextYouStreak = youCorrect ? bossMatch.youStreak + 1 : 0;
    const nextYouMaxStreak = Math.max(bossMatch.youMaxStreak, nextYouStreak);
    const youScoreDelta = youCorrect ? calculateQuestionScore(true, youRemaining, nextYouStreak) : 0;
    const nextYouScore = bossMatch.youScore + youScoreDelta;

    if (youCorrect) {
      soundFX.playCorrect();
    } else {
      soundFX.playWrong();
    }

    const bossTimeout = bossMatch.bossAnsweredIndex === null;
    const bossCorrect = !bossTimeout && bossMatch.bossAnsweredIndex === q.correctIndex;
    const bossElapsed =
      bossMatch.bossAnsweredAt !== null
        ? bossMatch.bossAnsweredAt - bossMatch.questionStartedAt
        : GAME_CONFIG.QUESTION_TIME_MS;
    const bossRemaining = Math.max(0, GAME_CONFIG.QUESTION_TIME_MS - bossElapsed);

    const nextBossCorrectCount = bossMatch.bossCorrectCount + (bossCorrect ? 1 : 0);
    const nextBossStreak = bossCorrect ? bossMatch.bossStreak + 1 : 0;
    const nextBossMaxStreak = Math.max(bossMatch.bossMaxStreak, nextBossStreak);
    const bossScoreDelta = bossCorrect
      ? calculateQuestionScore(true, bossRemaining, nextBossStreak)
      : 0;
    const nextBossScore = bossMatch.bossScore + bossScoreDelta;

    setBossMatch((prev) =>
      prev
        ? {
            ...prev,
            phase: 'REVEAL',
            youScore: nextYouScore,
            youCorrectCount: nextYouCorrectCount,
            youStreak: nextYouStreak,
            youMaxStreak: nextYouMaxStreak,
            youLastScoreDelta: youScoreDelta,
            bossScore: nextBossScore,
            bossCorrectCount: nextBossCorrectCount,
            bossStreak: nextBossStreak,
            bossMaxStreak: nextBossMaxStreak,
            bossLastScoreDelta: bossScoreDelta,
            revealData: {
              correctIndex: q.correctIndex,
              explanation: q.explanation,
            },
          }
        : null,
    );

    const advanceTimer = setTimeout(() => {
      setBossMatch((prev) => {
        if (!prev || prev.phase !== 'REVEAL') return prev;

        if (prev.questionIndex + 1 < prev.questions.length) {
          const nextAcc = rollEffectiveBossAccuracy(
            prev.boss,
            assetOverridesRef.current[prev.boss.id]?.accuracy,
          );
          const nextState: BossMatchState = {
            ...prev,
            phase: 'QUESTION',
            questionIndex: prev.questionIndex + 1,
            questionStartedAt: Date.now(),
            currentQuestionAccuracy: nextAcc,
            youAnsweredIndex: null,
            youAnsweredAt: null,
            youLastScoreDelta: 0,
            bossAnsweredIndex: null,
            bossAnsweredAt: null,
            bossLastScoreDelta: 0,
            revealData: null,
          };
          scheduleBossQuestionTimers(nextState);
          return nextState;
        }

        if (prev.youScore === prev.bossScore) {
          const refundedCash = prev.youCash + prev.boss.entryFee;
          const refundedBossCash = prev.bossCash + prev.bossAnte;
          const tieTaunt =
            prev.opponentKind === 'PROTAGONIST'
              ? generateProtagonistOpponentTaunt(
                  prev.opponentCharacterId,
                  'TIE',
                  false,
                  getCustomCharacterTextsOnly(prev.opponentCharacterId, assetOverridesRef.current),
                )
              : generateAuthenticBossTaunt(
                  { ...prev.boss, id: prev.opponentCharacterId },
                  'TIE',
                  false,
                  null,
                );
          setCash(refundedCash);
          setBossCashMap((prevMap) => ({ ...prevMap, [prev.boss.id]: refundedBossCash }));
          if (!bossRecordedRef.current) {
            const recId = `b_${Date.now()}`;
            bossRecordedRef.current = recId;
            appendHistoryRecord({
              id: recId,
              timestamp: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
              recordedAt: new Date().toLocaleString('zh-TW', { hour12: false }),
              mode: '關主挑戰',
              opponentName: prev.opponentDisplayName,
              result: 'TIE',
              bankruptPunished: false,
              isUltimatePunishment: false,
              cashAfter: refundedCash,
              tauntComment: tieTaunt,
            });
          }
          return {
            ...prev,
            phase: 'SUMMARY',
            youCash: refundedCash,
            bossCash: refundedBossCash,
            winnerId: null,
            bankruptedId: null,
            endReason: 'TIE',
            settlementDetail: null,
            generatedTaunt: tieTaunt,
          };
        }

        const winnerId = prev.youScore > prev.bossScore ? 'you' : 'boss';
        const outcome: 'WIN' | 'LOSS' = winnerId === 'you' ? 'WIN' : 'LOSS';
        const winnerScore = winnerId === 'you' ? prev.youScore : prev.bossScore;
        const loserScore = winnerId === 'you' ? prev.bossScore : prev.youScore;
        const winnerMaxStreak = winnerId === 'you' ? prev.youMaxStreak : prev.bossMaxStreak;

        const winnerCorrectCount =
          winnerId === 'you' ? prev.youCorrectCount : prev.bossCorrectCount;
        const loserCorrectCount =
          winnerId === 'you' ? prev.bossCorrectCount : prev.youCorrectCount;
        const loserCashBeforeFine = winnerId === 'you' ? prev.bossCash : prev.youCash;

        const detail = calculateSettlementFine(winnerScore, loserScore, winnerMaxStreak, {
          winnerCorrectCount,
          loserCorrectCount,
          loserCashBeforeFine,
        });

        let finalYouCash = prev.youCash;
        let finalBossCash = prev.bossCash;
        let postBankrupt: 'you' | 'boss' | null = null;

        if (winnerId === 'you') {
          const collected = detail.isUltimateDefeat
            ? prev.bossCash
            : Math.min(prev.bossCash, detail.totalFine);
          finalBossCash = detail.isUltimateDefeat
            ? 0
            : Math.max(0, prev.bossCash - detail.totalFine);
          finalYouCash = prev.youCash + prev.pot + collected;
          if (finalBossCash <= 0 || detail.isUltimateDefeat) postBankrupt = 'boss';
        } else {
          const collected = detail.isUltimateDefeat
            ? prev.youCash
            : Math.min(prev.youCash, detail.totalFine);
          finalYouCash = detail.isUltimateDefeat
            ? 0
            : Math.max(0, prev.youCash - detail.totalFine);
          finalBossCash = prev.bossCash + prev.pot + collected;
          if (finalYouCash <= 0 || detail.isUltimateDefeat) postBankrupt = 'you';
        }

        const authenticTaunt =
          prev.opponentKind === 'PROTAGONIST'
            ? generateProtagonistOpponentTaunt(
                prev.opponentCharacterId,
                outcome,
                Boolean(postBankrupt),
                getCustomCharacterTextsOnly(prev.opponentCharacterId, assetOverridesRef.current),
              )
            : generateAuthenticBossTaunt(
                { ...prev.boss, id: prev.opponentCharacterId },
                outcome,
                Boolean(postBankrupt),
                detail,
                getCustomCharacterTextsOnly(prev.opponentCharacterId, assetOverridesRef.current),
              );
        bossWinnerIdRef.current = winnerId;

        setCash(finalYouCash);
        setBossCashMap((prevMap) => ({ ...prevMap, [prev.boss.id]: finalBossCash }));
        if (!bossRecordedRef.current) {
          const recId = `b_${Date.now()}`;
          bossRecordedRef.current = recId;
          const isUltimate = Boolean(postBankrupt && detail.isUltimateDefeat);
          recordBossOutcomeStats(prev.boss.id, outcome, Boolean(postBankrupt), isUltimate);
          appendHistoryRecord({
            id: recId,
            timestamp: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
            recordedAt: new Date().toLocaleString('zh-TW', { hour12: false }),
            mode: '關主挑戰',
            opponentName: prev.opponentDisplayName,
            result: outcome,
            bankruptPunished: Boolean(postBankrupt),
            isUltimatePunishment: isUltimate,
            cashAfter: finalYouCash,
            tauntComment: authenticTaunt,
          });
        }

        if (postBankrupt) {
          soundFX.playBankruptAlarm();
        }

        return {
          ...prev,
          phase: postBankrupt ? 'PUNISHMENT' : 'SUMMARY',
          youCash: finalYouCash,
          bossCash: finalBossCash,
          winnerId,
          bankruptedId: postBankrupt,
          endReason: postBankrupt ? 'BANKRUPTCY' : 'POINTS',
          settlementDetail: detail,
          punishHits: 0,
          punishLog: [],
          generatedTaunt: authenticTaunt,
        };
      });
    }, 2400);

    bossTimersRef.current.push(advanceTimer);
  }, [
    bossMatch,
    nowMs,
    clearBossTimers,
    scheduleBossQuestionTimers,
    appendHistoryRecord,
    recordBossOutcomeStats,
  ]);

  const startBossMatch = useCallback(
    (boss: BossProfile) => {
      const unlocked =
        !boss.unlockRequirementBossId ||
        (bossStats[boss.unlockRequirementBossId]?.wins ?? 0) > 0;
      if (!unlocked || cash < boss.entryFee) return;
      clearBossTimers();
      bossRecordedRef.current = null;
      bossWinnerIdRef.current = null;

      let opponentKind: 'BOSS' | 'PROTAGONIST' = 'BOSS';
      let opponentCharacterId = boss.id;
      let opponentDisplayName = boss.name;
      let opponentDisplayTitle = boss.title;

      if (boss.isRandomMirrorStage) {
        const pool: Array<{
          kind: 'BOSS' | 'PROTAGONIST';
          id: string;
          name: string;
          title: string;
        }> = [
          ...BOSS_PROFILES.filter((b) => !b.isRandomMirrorStage).map((b) => ({
            kind: 'BOSS' as const,
            id: b.id,
            name: b.name,
            title: `${b.title} · 99% 終極版`,
          })),
          ...PROTAGONIST_ROLES.map((r) => ({
            kind: 'PROTAGONIST' as const,
            id: r.id,
            name: r.name,
            title: `${r.tagline} · 99% 鏡像版`,
          })),
        ];
        const picked = pool[Math.floor(Math.random() * pool.length)];
        if (picked) {
          opponentKind = picked.kind;
          opponentCharacterId = picked.id;
          opponentDisplayName = picked.name;
          opponentDisplayTitle = picked.title;
        }
      }

      const resolvedTexts = resolveCharacterTexts(opponentCharacterId, assetOverrides);
      const customAccOverride = assetOverrides[boss.id]?.accuracy;
      const effectiveBoss: BossProfile = {
        ...boss,
        accuracy: resolveBossAccuracy(boss, assetOverrides),
        catchphrase: resolvedTexts.catchphrase,
        punishLine: resolvedTexts.winTaunt,
        bankruptLine: resolvedTexts.lossTaunt,
      };
      const firstQuestionAccuracy = rollEffectiveBossAccuracy(effectiveBoss, customAccOverride);

      const nextCash = cash - effectiveBoss.entryFee;
      setCash(nextCash);

      const recordedBossCash = getRecordedBossCash(effectiveBoss);
      const preMatchBossCash =
        recordedBossCash <= 0 ? effectiveBoss.startingCash : recordedBossCash;
      const bossAnte = Math.min(preMatchBossCash, effectiveBoss.entryFee);
      const bossRemainingCash = Math.max(0, preMatchBossCash - bossAnte);

      const questions = pickMatchQuestions(
        GAME_CONFIG.QUESTIONS_PER_MATCH,
        recentQuestionIdsRef.current,
      );
      recentQuestionIdsRef.current = [
        ...recentQuestionIdsRef.current,
        ...questions.map((q) => q.id),
      ].slice(-150);

      const bossAnswerPlan = createBossSlumpAnswerPlan(
        effectiveBoss.stageNumber,
        questions.length,
      );

      const initialState: BossMatchState = {
        boss: effectiveBoss,
        opponentKind,
        opponentCharacterId,
        opponentDisplayName,
        opponentDisplayTitle,
        currentQuestionAccuracy: firstQuestionAccuracy,
        phase: 'COUNTDOWN',
        questions,
        questionIndex: 0,
        questionStartedAt: Date.now(),
        pot: effectiveBoss.entryFee + bossAnte,
        youCash: nextCash,
        youScore: 0,
        youCorrectCount: 0,
        youStreak: 0,
        youMaxStreak: 0,
        youAnsweredIndex: null,
        youAnsweredAt: null,
        youLastScoreDelta: 0,
        bossCash: bossRemainingCash,
        bossAnte,
        bossMaxCashRef: Math.max(effectiveBoss.startingCash, preMatchBossCash),
        bossAnswerPlan,
        bossScore: 0,
        bossCorrectCount: 0,
        bossStreak: 0,
        bossMaxStreak: 0,
        bossAnsweredIndex: null,
        bossAnsweredAt: null,
        bossLastScoreDelta: 0,
        revealData: null,
        winnerId: null,
        bankruptedId: null,
        endReason: null,
        settlementDetail: null,
        punishHits: 0,
        punishLog: [],
        generatedTaunt: effectiveBoss.catchphrase,
      };
      setBossMatch(initialState);

      const startTimer = setTimeout(() => {
        setBossMatch((prev) => {
          if (!prev) return null;
          const started: BossMatchState = {
            ...prev,
            phase: 'QUESTION',
            questionStartedAt: Date.now(),
          };
          scheduleBossQuestionTimers(started);
          return started;
        });
      }, 1800);
      bossTimersRef.current.push(startTimer);
    },
    [
      cash,
      bossStats,
      assetOverrides,
      getRecordedBossCash,
      clearBossTimers,
      scheduleBossQuestionTimers,
    ],
  );

  const sendWs = useCallback((payload: ClientMessage) => {
    if (!MULTIPLAYER_OPEN) return;
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  useEffect(() => {
    if (!MULTIPLAYER_OPEN) return;
    let active = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (!active) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!active) return;
        setWsConnected(true);
        setMpError(null);
        ws.send(JSON.stringify({ type: 'auth', name: playerName, cash }));
      };

      ws.onmessage = (event) => {
        if (!active) return;
        let msg: ServerMessage;
        try {
          msg = JSON.parse(event.data) as ServerMessage;
        } catch {
          return;
        }

        if (msg.type === 'welcome') {
          setMyClientId(msg.clientId);
          setOnlineCount(msg.onlineCount);
          setOpenRoomsCount(msg.openRoomsCount);
        } else if (msg.type === 'lobby:stats') {
          setOnlineCount(msg.onlineCount);
          setOpenRoomsCount(msg.openRoomsCount);
        } else if (msg.type === 'error') {
          setMpError(msg.message);
        } else if (msg.type === 'room:state') {
          setMpError(null);
          setMpRoom(msg.room);
          if (msg.room.phase === 'COUNTDOWN') {
            recordedMpMatchRef.current = null;
          }
          if (msg.room.phase === 'PUNISHMENT' && msg.room.punishHits === 0) {
            soundFX.playBankruptAlarm();
          }
        } else if (msg.type === 'room:closed') {
          setMpRoom(null);
          setMpError(msg.reason);
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setWsConnected(false);
        reconnectTimer = setTimeout(connect, 2200);
      };
    };

    connect();

    return () => {
      active = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (wsConnected) {
      sendWs({ type: 'auth', name: playerName, cash });
    }
  }, [wsConnected, playerName, cash, sendWs]);

  const lastMpRecordIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!mpRoom || !myClientId) return;
    const me = mpRoom.players.find((p) => p.id === myClientId);
    const opp = mpRoom.players.find((p) => p.id !== myClientId);
    if (me && (mpRoom.phase === 'PUNISHMENT' || mpRoom.phase === 'SUMMARY')) {
      setCash(me.cash);
    }

    const matchKey = `${mpRoom.code}_${mpRoom.questionIndex}_${mpRoom.endReason}`;
    if (
      (mpRoom.phase === 'PUNISHMENT' || mpRoom.phase === 'SUMMARY') &&
      opp &&
      recordedMpMatchRef.current !== matchKey
    ) {
      recordedMpMatchRef.current = matchKey;
      const result: 'WIN' | 'LOSS' | 'TIE' =
        mpRoom.endReason === 'TIE' ? 'TIE' : mpRoom.winnerId === myClientId ? 'WIN' : 'LOSS';
      const isPunished = mpRoom.phase === 'PUNISHMENT';
      const isUltimateMp = Boolean(isPunished && mpRoom.settlementDetail?.isUltimateDefeat);
      const autoTaunt = generateMultiplayerTaunt(
        selectedProtagonistId,
        result,
        isPunished,
        getCustomCharacterTextsOnly(selectedProtagonistId, assetOverridesRef.current),
      );
      if (result !== 'TIE') {
        setMpStats((prev) => ({
          wins: prev.wins + (result === 'WIN' ? 1 : 0),
          losses: prev.losses + (result === 'LOSS' ? 1 : 0),
          spankedBoss: prev.spankedBoss + (result === 'WIN' && isPunished ? 1 : 0),
          spankedByBoss: prev.spankedByBoss + (result === 'LOSS' && isPunished ? 1 : 0),
          ultimateSpankedBoss:
            (prev.ultimateSpankedBoss ?? 0) + (result === 'WIN' && isUltimateMp ? 1 : 0),
          ultimateSpankedByBoss:
            (prev.ultimateSpankedByBoss ?? 0) + (result === 'LOSS' && isUltimateMp ? 1 : 0),
        }));
      }
      const recId = `mp_${Date.now()}`;
      lastMpRecordIdRef.current = recId;
      appendHistoryRecord({
        id: recId,
        timestamp: new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' }),
        recordedAt: new Date().toLocaleString('zh-TW', { hour12: false }),
        mode: '真人連線',
        opponentName: opp.name,
        result,
        bankruptPunished: isPunished,
        isUltimatePunishment: isUltimateMp,
        cashAfter: me?.cash ?? cash,
        tauntComment: autoTaunt,
      });
    }

    if (
      mpRoom.phase === 'PUNISHMENT' &&
      mpRoom.punishLog.length > 0 &&
      lastMpRecordIdRef.current &&
      mpRoom.winnerId === myClientId
    ) {
      const latest = mpRoom.punishLog[mpRoom.punishLog.length - 1];
      updateHistoryTaunt(lastMpRecordIdRef.current, latest);
    }
  }, [mpRoom, myClientId, selectedProtagonistId, appendHistoryRecord, updateHistoryTaunt, cash]);

  const lastBeepSecRef = useRef<number>(-1);
  useEffect(() => {
    const activePhase = bossMatch?.phase ?? mpRoom?.phase;
    const startedAt = bossMatch?.questionStartedAt ?? mpRoom?.questionStartedAt;
    if (activePhase !== 'QUESTION' || !startedAt) {
      lastBeepSecRef.current = -1;
      return;
    }
    const rem = Math.max(0, GAME_CONFIG.QUESTION_TIME_MS - (nowMs - startedAt));
    const sec = Math.ceil(rem / 1000);
    if (sec >= 1 && sec <= 2 && sec !== lastBeepSecRef.current) {
      lastBeepSecRef.current = sec;
      soundFX.playTick(true);
    }
  }, [nowMs, bossMatch, mpRoom]);

  const handleToggleMute = () => {
    soundFX.muted = !muted;
    setMuted(!muted);
  };

  const handleClaimRescue = () => {
    const rescued = Math.max(cash, GAME_CONFIG.RESCUE_CASH);
    setCash(rescued);
    if (wsConnected) sendWs({ type: 'sync_cash', cash: rescued });
    if (bossMatch) {
      clearBossTimers();
      setBossMatch(null);
    }
    if (mpRoom) {
      sendWs({ type: 'room:leave' });
      setMpRoom(null);
    }
  };

  useEffect(() => {
    if (!confirmReset) return;
    const t = setTimeout(() => setConfirmReset(false), 4500);
    return () => clearTimeout(t);
  }, [confirmReset]);

  const handleSelectProtagonist = (roleId: string) => {
    const nextRole = getProtagonistById(roleId);
    setSelectedProtagonistId(nextRole.id);
  };

  const handleUpdateAssetSlot = useCallback(
    (characterId: string, slot: GallerySlotKind, override: SlotOverride) => {
      setAssetOverrides((prev) => {
        const next: AllAssetOverrides = {
          ...prev,
          [characterId]: {
            ...(prev[characterId] ?? {}),
            [slot]: override,
          },
        };
        void persistAllAssetOverrides(next);
        return next;
      });
    },
    [],
  );

  const handleResetAssetSlot = useCallback((characterId: string, slot: GallerySlotKind) => {
    setAssetOverrides((prev) => {
      const charOv = { ...(prev[characterId] ?? {}) };
      delete charOv[slot];
      const next = { ...prev };
      if (Object.keys(charOv).length === 0) {
        delete next[characterId];
      } else {
        next[characterId] = charOv;
      }
      void persistAllAssetOverrides(next);
      return next;
    });
  }, []);

  const handleResetCharacterAssets = useCallback((characterId: string) => {
    setAssetOverrides((prev) => {
      const next = { ...prev };
      delete next[characterId];
      void persistAllAssetOverrides(next);
      return next;
    });
  }, []);

  const handleUpdateCharacterTexts = useCallback(
    (characterId: string, texts: CharacterTextConfig) => {
      setAssetOverrides((prev) => {
        const next: AllAssetOverrides = {
          ...prev,
          [characterId]: {
            ...(prev[characterId] ?? {}),
            texts,
          },
        };
        void persistAllAssetOverrides(next);
        return next;
      });
    },
    [],
  );

  const handleUpdateBossAccuracy = useCallback(
    (bossId: string, accuracy?: number) => {
      setAssetOverrides((prev) => {
        const cur = { ...(prev[bossId] ?? {}) };
        if (typeof accuracy === 'number' && Number.isFinite(accuracy)) {
          cur.accuracy = Math.max(0.1, Math.min(1, accuracy));
        } else {
          delete cur.accuracy;
        }
        const next: AllAssetOverrides = { ...prev };
        if (Object.keys(cur).length === 0) {
          delete next[bossId];
        } else {
          next[bossId] = cur;
        }
        void persistAllAssetOverrides(next);
        return next;
      });
    },
    [],
  );

  const handleResetAllAssetOverrides = useCallback(() => {
    setAssetOverrides({});
    void persistAllAssetOverrides({});
  }, []);

  const handleResetAllState = () => {
    clearBossTimers();
    setBossMatch(null);
    if (mpRoom) {
      sendWs({ type: 'room:leave' });
      setMpRoom(null);
    }
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
    bossRecordedRef.current = null;
    recordedMpMatchRef.current = null;
    recentQuestionIdsRef.current = [];
    setSelectedProtagonistId(DEFAULT_PROTAGONIST.id);
    setCash(GAME_CONFIG.INITIAL_CASH);
    setBossCashMap({});
    setBossStats({});
    setMpStats(EMPTY_STATS);
    setHistory([]);
    setGalleryUnlocked(false);
    setMpError(null);
    setConfirmReset(false);
    setResetToast(true);
    setTimeout(() => setResetToast(false), 2600);
    if (wsConnected) sendWs({ type: 'sync_cash', cash: GAME_CONFIG.INITIAL_CASH });
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  };

  const handleBossStrike = useCallback(
    (description?: string) => {
      const cleanDesc = description?.trim();
      setBossMatch((prev) => {
        if (!prev) return null;
        const nextHits = prev.punishHits + 1;
        const fallback =
          DEFAULT_SOLO_HAND_LINES[
            Math.min(nextHits - 1, DEFAULT_SOLO_HAND_LINES.length - 1)
          ] ?? DEFAULT_SOLO_HAND_LINES[0];
        const entry = `第 ${nextHits} 掌：${cleanDesc || fallback}`;
        return {
          ...prev,
          punishHits: nextHits,
          punishLog: [...prev.punishLog, entry],
        };
      });
      // Only update history taunt from strike log when the player won and is spanking the boss;
      // when the player gets spanked, preserve the boss's authentic / custom victory taunt!
      if (bossWinnerIdRef.current === 'you' && cleanDesc && bossRecordedRef.current) {
        updateHistoryTaunt(bossRecordedRef.current, cleanDesc);
      }
    },
    [updateHistoryTaunt],
  );

  const handleLocalAccountsChange = useCallback((accounts: PlayerAccountRecord[]) => {
    setLocalAccounts(accounts);
    saveLocalAccounts(accounts);
  }, []);

  const handleAccountLoginSuccess = useCallback((account: PlayerAccountRecord) => {
    skipNextSaveRef.current = true;
    const firstMatch = account.history?.[0];
    lastSyncedMatchSigRef.current = firstMatch
      ? `${firstMatch.id}::${firstMatch.tauntComment}`
      : '';
    try {
      localStorage.setItem(ACTIVE_ACCOUNT_STORAGE_KEY, account.username);
      localStorage.setItem(LAST_USED_USERNAME_KEY, account.username);
    } catch {
      // Ignore storage errors
    }
    setActiveAccount(account);
    setSelectedProtagonistId(getProtagonistById(account.selectedProtagonistId).id);
    setPlayerName(account.nickname || account.username);
    setCash(account.cash);
    setBossCashMap(account.bossCashMap ?? {});
    setBossStats(account.bossStats ?? {});
    setHistory(account.history ?? []);
    setActiveTab('BOSS');
  }, []);

  const handleLogoutAccount = useCallback(() => {
    try {
      localStorage.removeItem(ACTIVE_ACCOUNT_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    if (liveActiveAccount) {
      const flushRecord: PlayerAccountRecord = {
        ...liveActiveAccount,
        updatedAt: new Date().toISOString(),
      };
      void syncPlayerToRemoteSheet(flushRecord);
      const latestMatch = flushRecord.history[0];
      if (latestMatch) {
        const sig = `${latestMatch.id}::${latestMatch.tauntComment}`;
        if (sig !== lastSyncedMatchSigRef.current) {
          lastSyncedMatchSigRef.current = sig;
          void syncMatchLogToRemoteSheet(flushRecord, latestMatch);
        }
      }
    }
    clearBossTimers();
    setBossMatch(null);
    if (mpRoom) {
      sendWs({ type: 'room:leave' });
      setMpRoom(null);
    }
    setActiveAccount(null);
  }, [liveActiveAccount, clearBossTimers, mpRoom, sendWs]);

  const requestSheetConfirm = useCallback((req: SheetConfirmRequest) => {
    setConfirmError(null);
    setPendingSheetConfirm(req);
  }, []);

  const handleConfirmSheetAction = useCallback(async () => {
    if (!pendingSheetConfirm) return;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      await pendingSheetConfirm.onConfirm();
      setPendingSheetConfirm(null);
    } catch (err) {
      setConfirmError(err instanceof Error ? err.message : '執行試算表寫入時發生錯誤。');
    } finally {
      setConfirmBusy(false);
    }
  }, [pendingSheetConfirm]);

  // Mandatory login / registration gate (no guest entry)
  if (!activeAccount) {
    return (
      <StartAuthScreen
        localAccounts={localAccounts}
        onLocalAccountsChange={handleLocalAccountsChange}
        onLoginSuccess={handleAccountLoginSuccess}
      />
    );
  }

  // =========================================================
  // ACTIVE MATCH VIEWS
  // =========================================================
  if (bossMatch) {
    const oppProtag =
      bossMatch.opponentKind === 'PROTAGONIST'
        ? resolvedProtagonists.find((r) => r.id === bossMatch.opponentCharacterId) ??
          resolvedDefaultProtagonist
        : null;
    const bossAssets = oppProtag
      ? {
          avatar: oppProtag.avatar,
          awkwardAvatar: oppProtag.awkwardAvatar,
          rearPunish: oppProtag.rearPunish,
          specialPunish: oppProtag.specialPunish,
          avatarClass: oppProtag.avatarClass,
          awkwardClass: oppProtag.awkwardClass,
          punishClass: oppProtag.punishClass,
          specialPunishClass: oppProtag.specialPunishClass,
        }
      : resolveBossAssetsWithOverrides(bossMatch.opponentCharacterId, assetOverrides);
    const playerTexts = resolveCharacterTexts(selectedProtagonist.id, assetOverrides);

    if (bossMatch.phase === 'PUNISHMENT') {
      const isYouPunisher = bossMatch.winnerId === 'you';
      const isSpecial = Boolean(bossMatch.settlementDetail?.isUltimateDefeat);
      const rearAsset = isYouPunisher
        ? isSpecial
          ? bossAssets.specialPunish
          : bossAssets.rearPunish
        : isSpecial
          ? selectedProtagonist.specialPunish
          : selectedProtagonist.rearPunish;
      const rearClass = isYouPunisher
        ? isSpecial
          ? bossAssets.specialPunishClass
          : bossAssets.punishClass
        : isSpecial
          ? selectedProtagonist.specialPunishClass
          : selectedProtagonist.punishClass;
      return (
        <div className="min-h-screen bg-[#0B1221]">
          <PunishmentStage
            isYouPunisher={isYouPunisher}
            punisherName={isYouPunisher ? playerName : bossMatch.opponentDisplayName}
            victimName={isYouPunisher ? bossMatch.opponentDisplayName : playerName}
            punisherAvatar={isYouPunisher ? selectedProtagonist.avatar : bossAssets.avatar}
            punisherAvatarClass={
              isYouPunisher ? selectedProtagonist.avatarClass : bossAssets.avatarClass
            }
            victimAvatar={
              isYouPunisher ? bossAssets.awkwardAvatar : selectedProtagonist.awkwardAvatar
            }
            victimAvatarClass={
              isYouPunisher ? bossAssets.awkwardClass : selectedProtagonist.awkwardClass
            }
            rearSceneImage={rearAsset.image}
            rearSceneClass={rearClass}
            buttockTarget={{ cx: rearAsset.cx, cy: rearAsset.cy }}
            hits={bossMatch.punishHits}
            maxHits={
              bossMatch.settlementDetail?.isUltimateDefeat
                ? GAME_CONFIG.ULTIMATE_PUNISH_HITS
                : GAME_CONFIG.MAX_PUNISH_HITS
            }
            punishLog={bossMatch.punishLog}
            settlementDetail={bossMatch.settlementDetail}
            isBossMode={true}
            bossPunishLine={bossMatch.generatedTaunt}
            bossBankruptLine={bossMatch.generatedTaunt}
            victimSpeechLine={playerTexts.lossTaunt}
            opponentLaughLine={bossMatch.generatedTaunt}
            presetDescriptions={getRolePunishPresets(
              bossMatch.opponentKind === 'BOSS' ? bossMatch.opponentCharacterId : undefined,
              !isYouPunisher,
            )}
            onStrike={handleBossStrike}
            onClaimRescue={handleClaimRescue}
            onRematch={() => startBossMatch(bossMatch.boss)}
            onBackToLobby={() => {
              clearBossTimers();
              setBossMatch(null);
            }}
            canRematch={cash >= bossMatch.boss.entryFee}
          />
        </div>
      );
    }

    if (bossMatch.phase === 'SUMMARY') {
      return (
        <div className="min-h-screen bg-[#0B1221]">
          <MatchSummaryView
            winnerName={
              bossMatch.winnerId === 'you'
                ? playerName
                : bossMatch.winnerId === 'boss'
                  ? bossMatch.opponentDisplayName
                  : null
            }
            isYouWinner={bossMatch.winnerId === 'you'}
            isTie={bossMatch.endReason === 'TIE'}
            endReason={bossMatch.endReason}
            settlementDetail={bossMatch.settlementDetail}
            youName={playerName}
            youScore={bossMatch.youScore}
            youMaxStreak={bossMatch.youMaxStreak}
            youCash={bossMatch.youCash}
            youAvatar={
              bossMatch.winnerId === 'boss'
                ? selectedProtagonist.awkwardAvatar
                : selectedProtagonist.avatar
            }
            oppName={bossMatch.opponentDisplayName}
            oppScore={bossMatch.bossScore}
            oppMaxStreak={bossMatch.bossMaxStreak}
            oppCash={bossMatch.bossCash}
            oppAvatar={
              bossMatch.winnerId === 'you' ? bossAssets.awkwardAvatar : bossAssets.avatar
            }
            pot={bossMatch.pot}
            canRematch={cash >= bossMatch.boss.entryFee}
            rematchDisabledReason={
              cash <= 0
                ? '目前現金 $0（已破產），請返大廳領取重振資金'
                : `資金不足 $${bossMatch.boss.entryFee.toLocaleString()}（尚差 $${(bossMatch.boss.entryFee - cash).toLocaleString()}），無法再戰`
            }
            onRematch={() => {
              if (cash >= bossMatch.boss.entryFee) {
                startBossMatch(bossMatch.boss);
              }
            }}
            onBackToLobby={() => {
              clearBossTimers();
              setBossMatch(null);
            }}
          />
        </div>
      );
    }

    const q = bossMatch.questions[bossMatch.questionIndex];
    const remainingMs =
      bossMatch.phase === 'QUESTION'
        ? Math.max(0, GAME_CONFIG.QUESTION_TIME_MS - (nowMs - bossMatch.questionStartedAt))
        : GAME_CONFIG.QUESTION_TIME_MS;

    const youFighter: ArenaFighter = {
      id: 'you',
      name: playerName,
      subtitle: selectedProtagonist.tagline,
      avatar: selectedProtagonist.avatar,
      cash: bossMatch.youCash,
      maxCashReference: Math.max(GAME_CONFIG.INITIAL_CASH, bossMatch.youCash + bossMatch.boss.entryFee),
      score: bossMatch.youScore,
      correctCount: bossMatch.youCorrectCount,
      streak: bossMatch.youStreak,
      maxStreak: bossMatch.youMaxStreak,
      answeredIndex: bossMatch.youAnsweredIndex,
      lastScoreDelta: bossMatch.youLastScoreDelta,
    };

    const isFluctuatingBoss =
      typeof bossMatch.boss.accuracyMin === 'number' &&
      typeof bossMatch.boss.accuracyMax === 'number' &&
      typeof assetOverrides[bossMatch.boss.id]?.accuracy !== 'number';

    const bossFighter: ArenaFighter = {
      id: 'boss',
      name: bossMatch.opponentDisplayName,
      subtitle: isFluctuatingBoss
        ? `${bossMatch.opponentDisplayTitle} · 本題浮動 ${Math.round(bossMatch.currentQuestionAccuracy * 100)}%`
        : bossMatch.opponentDisplayTitle,
      avatar: bossAssets.avatar,
      cash: bossMatch.bossCash,
      maxCashReference: bossMatch.bossMaxCashRef,
      score: bossMatch.bossScore,
      correctCount: bossMatch.bossCorrectCount,
      streak: bossMatch.bossStreak,
      maxStreak: bossMatch.bossMaxStreak,
      answeredIndex: bossMatch.bossAnsweredIndex,
      lastScoreDelta: bossMatch.bossLastScoreDelta,
    };

    return (
      <div className="min-h-screen bg-[#0B1221]">
        <QuizBattleArena
          modeLabel={`關主挑戰 · 第 ${bossMatch.boss.stageNumber} 關 · ${bossMatch.boss.city}`}
          pot={bossMatch.pot}
          phase={bossMatch.phase}
          questionIndex={bossMatch.questionIndex}
          totalQuestions={bossMatch.questions.length}
          remainingMs={remainingMs}
          questionDurationMs={GAME_CONFIG.QUESTION_TIME_MS}
          question={q ?? null}
          revealData={bossMatch.revealData}
          you={youFighter}
          opponent={bossFighter}
          onSelectAnswer={(idx) => {
            soundFX.playLockIn();
            setBossMatch((prev) =>
              prev && prev.phase === 'QUESTION' && prev.youAnsweredIndex === null
                ? { ...prev, youAnsweredIndex: idx, youAnsweredAt: Date.now() }
                : prev,
            );
          }}
          onForfeit={() => {
            clearBossTimers();
            setBossMatch(null);
          }}
        />
      </div>
    );
  }

  if (mpRoom && myClientId) {
    const me = mpRoom.players.find((p) => p.id === myClientId);
    const opp = mpRoom.players.find((p) => p.id !== myClientId);

    if (mpRoom.phase === 'WAITING' || !opp) {
      return (
        <div className="min-h-screen bg-[#0B1221] px-4 py-12">
          <div className="mx-auto max-w-lg rounded-2xl border border-slate-700/80 bg-[#162038] p-8 text-center shadow-2xl">
            <p className="text-xs font-semibold text-amber-300">
              {mpRoom.isPublic ? '公開配對房間 · 等待對手加入' : '私人連線房間 · 分享房號邀請好友'}
            </p>
            <h2 className="mt-2 text-2xl font-black text-white">房間代碼</h2>

            <div className="mt-4 flex items-center justify-center gap-3">
              <div className="rounded-xl border border-amber-400/50 bg-[#0B1221] px-6 py-3 font-mono-num text-4xl font-black tracking-[0.25em] text-amber-400">
                {mpRoom.code}
              </div>
              <button
                type="button"
                onClick={() => handleCopyCode(mpRoom.code)}
                className="flex h-14 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-4 text-sm font-bold text-slate-200 transition-colors hover:bg-slate-700"
              >
                {copiedCode ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
                <span>{copiedCode ? '已複製' : '複製'}</span>
              </button>
            </div>

            <div className="mt-6 rounded-xl border border-slate-700/60 bg-[#0E1629] p-4 text-sm text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">進場賭注</span>
                <span className="font-mono-num font-bold text-amber-400">
                  ${mpRoom.stake.toLocaleString()}
                </span>
              </div>
              <div className="mt-2 flex justify-between">
                <span className="text-slate-400">房內人數</span>
                <span className="font-mono-num font-bold text-white">{mpRoom.players.length} / 2 人</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                sendWs({ type: 'room:leave' });
                setMpRoom(null);
              }}
              className="mt-6 w-full rounded-xl border border-slate-700 bg-slate-800 py-3 text-sm font-bold text-slate-300 hover:bg-slate-700"
            >
              取消並返回大廳
            </button>
          </div>
        </div>
      );
    }

    if (mpRoom.phase === 'PUNISHMENT' && me) {
      const isYouPunisher = mpRoom.winnerId === myClientId;
      const isSpecial = Boolean(mpRoom.settlementDetail?.isUltimateDefeat);
      const rearAsset = isYouPunisher
        ? isSpecial
          ? resolvedDefaultProtagonist.specialPunish
          : resolvedDefaultProtagonist.rearPunish
        : isSpecial
          ? selectedProtagonist.specialPunish
          : selectedProtagonist.rearPunish;
      const rearClass = isYouPunisher
        ? isSpecial
          ? resolvedDefaultProtagonist.specialPunishClass
          : resolvedDefaultProtagonist.punishClass
        : isSpecial
          ? selectedProtagonist.specialPunishClass
          : selectedProtagonist.punishClass;
      return (
        <div className="min-h-screen bg-[#0B1221]">
          <PunishmentStage
            isYouPunisher={isYouPunisher}
            punisherName={isYouPunisher ? me.name : opp.name}
            victimName={isYouPunisher ? opp.name : me.name}
            punisherAvatar={
              isYouPunisher ? selectedProtagonist.avatar : resolvedDefaultProtagonist.avatar
            }
            punisherAvatarClass={
              isYouPunisher
                ? selectedProtagonist.avatarClass
                : resolvedDefaultProtagonist.avatarClass
            }
            victimAvatar={
              isYouPunisher
                ? resolvedDefaultProtagonist.awkwardAvatar
                : selectedProtagonist.awkwardAvatar
            }
            victimAvatarClass={
              isYouPunisher
                ? resolvedDefaultProtagonist.awkwardClass
                : selectedProtagonist.awkwardClass
            }
            rearSceneImage={rearAsset.image}
            rearSceneClass={rearClass}
            buttockTarget={{ cx: rearAsset.cx, cy: rearAsset.cy }}
            hits={mpRoom.punishHits}
            maxHits={mpRoom.maxPunishHits}
            punishLog={mpRoom.punishLog}
            settlementDetail={mpRoom.settlementDetail}
            isBossMode={false}
            victimSpeechLine={resolveCharacterTexts(selectedProtagonist.id, assetOverrides).lossTaunt}
            opponentLaughLine={generateMultiplayerTaunt(
              resolvedDefaultProtagonist.id,
              'WIN',
              true,
              getCustomCharacterTextsOnly(resolvedDefaultProtagonist.id, assetOverrides),
            )}
            presetDescriptions={getRolePunishPresets('multiplayer')}
            onStrike={(description) => sendWs({ type: 'punish:hit', description })}
            onClaimRescue={handleClaimRescue}
            onRematch={() => sendWs({ type: 'match:rematch' })}
            onBackToLobby={() => {
              sendWs({ type: 'room:leave' });
              setMpRoom(null);
            }}
            canRematch={me.cash >= mpRoom.stake && opp.cash >= mpRoom.stake}
          />
        </div>
      );
    }

    if (mpRoom.phase === 'SUMMARY' && me) {
      return (
        <div className="min-h-screen bg-[#0B1221]">
          <MatchSummaryView
            winnerName={mpRoom.winnerId === myClientId ? me.name : opp.name}
            isYouWinner={mpRoom.winnerId === myClientId}
            isTie={mpRoom.endReason === 'TIE'}
            endReason={mpRoom.endReason}
            settlementDetail={mpRoom.settlementDetail}
            youName={me.name}
            youScore={me.score}
            youMaxStreak={me.maxStreak}
            youCash={me.cash}
            youAvatar={
              mpRoom.endReason !== 'TIE' && mpRoom.winnerId !== myClientId
                ? selectedProtagonist.awkwardAvatar
                : selectedProtagonist.avatar
            }
            oppName={opp.name}
            oppScore={opp.score}
            oppMaxStreak={opp.maxStreak}
            oppCash={opp.cash}
            oppAvatar={
              mpRoom.endReason !== 'TIE' && mpRoom.winnerId === myClientId
                ? resolvedDefaultProtagonist.awkwardAvatar
                : resolvedDefaultProtagonist.avatar
            }
            pot={mpRoom.pot}
            canRematch={me.cash >= mpRoom.stake && opp.cash >= mpRoom.stake}
            rematchDisabledReason={
              me.cash <= 0
                ? '你已破產（$0），無法直接再戰'
                : me.cash < mpRoom.stake
                  ? `你的現金不足 $${mpRoom.stake.toLocaleString()}，無法再戰`
                  : '對手資金不足此場賭注，無法再戰'
            }
            onRematch={() => sendWs({ type: 'match:rematch' })}
            onBackToLobby={() => {
              sendWs({ type: 'room:leave' });
              setMpRoom(null);
            }}
          />
        </div>
      );
    }

    if (me) {
      const remainingMs =
        mpRoom.phase === 'QUESTION' && mpRoom.questionStartedAt
          ? Math.max(0, mpRoom.questionDurationMs - (nowMs - mpRoom.questionStartedAt))
          : mpRoom.questionDurationMs;

      const youFighter: ArenaFighter = {
        id: me.id,
        name: me.name,
        subtitle: selectedProtagonist.tagline,
        avatar: selectedProtagonist.avatar,
        cash: me.cash,
        maxCashReference: Math.max(GAME_CONFIG.INITIAL_CASH, me.cash + mpRoom.stake),
        score: me.score,
        correctCount: me.correctCount,
        streak: me.streak,
        maxStreak: me.maxStreak,
        answeredIndex: me.answeredIndex,
        lastScoreDelta: me.lastScoreDelta,
      };

      const oppFighter: ArenaFighter = {
        id: opp.id,
        name: opp.name,
        subtitle: '連線對手',
        avatar: resolvedDefaultProtagonist.avatar,
        cash: opp.cash,
        maxCashReference: Math.max(GAME_CONFIG.INITIAL_CASH, opp.cash + mpRoom.stake),
        score: opp.score,
        correctCount: opp.correctCount,
        streak: opp.streak,
        maxStreak: opp.maxStreak,
        answeredIndex: opp.answeredIndex,
        lastScoreDelta: opp.lastScoreDelta,
      };

      return (
        <div className="min-h-screen bg-[#0B1221]">
          <QuizBattleArena
            modeLabel={`真人連線 · 房號 ${mpRoom.code}`}
            pot={mpRoom.pot}
            phase={
              mpRoom.phase === 'COUNTDOWN' || mpRoom.phase === 'QUESTION' || mpRoom.phase === 'REVEAL'
                ? mpRoom.phase
                : 'REVEAL'
            }
            questionIndex={mpRoom.questionIndex}
            totalQuestions={mpRoom.totalQuestions}
            remainingMs={remainingMs}
            questionDurationMs={mpRoom.questionDurationMs}
            question={mpRoom.currentQuestion}
            revealData={mpRoom.revealData}
            you={youFighter}
            opponent={oppFighter}
            onSelectAnswer={(idx) => {
              soundFX.playLockIn();
              sendWs({ type: 'answer:submit', optionIndex: idx });
            }}
            onForfeit={() => {
              sendWs({ type: 'room:leave' });
              setMpRoom(null);
            }}
          />
        </div>
      );
    }
  }

  // =========================================================
  // LOBBY SHELL
  // =========================================================
  const minBossEntryFee = Math.min(...BOSS_PROFILES.map((b) => b.entryFee));
  const isBankrupt = cash <= 0;
  const belowMinBossFee = cash < minBossEntryFee;
  const belowMinMpStake = cash < GAME_CONFIG.STAKE_OPTIONS[0];

  return (
    <div className="min-h-screen bg-[#0B1221] text-slate-100">
      <header className="border-b border-slate-800 bg-[#0E1629]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-4">
          <button
            type="button"
            onClick={() => setActiveTab('BOSS')}
            className="text-xl font-black tracking-tight text-white whitespace-nowrap shrink-0"
          >
            超級智慧王
          </button>

          <nav className="flex items-center gap-6 overflow-x-auto text-sm font-semibold">
            {(
              [
                { id: 'BOSS', label: '關主挑戰' },
                { id: 'MULTIPLAYER', label: '連線對戰（尚未開放）' },
                { id: 'GALLERY', label: '藝廊' },
                { id: 'RULES', label: '遊戲規則' },
                { id: 'HISTORY', label: '戰績紀錄' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  activeTab === tab.id
                    ? 'text-amber-400 underline decoration-2 underline-offset-8'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleLogoutAccount}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/90 px-3 py-2 text-xs font-bold text-slate-200 transition-colors hover:border-amber-400/60 hover:text-amber-300 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5 text-amber-400" />
              <span>登出帳號</span>
            </button>
            {belowMinMpStake ? (
              <button
                type="button"
                onClick={handleClaimRescue}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-black text-slate-950 transition-colors hover:bg-emerald-400 whitespace-nowrap shrink-0"
              >
                {isBankrupt
                  ? `已破產 · 領取 $${GAME_CONFIG.RESCUE_CASH.toLocaleString()} 重振資金`
                  : `補齊至 $${GAME_CONFIG.RESCUE_CASH.toLocaleString()} 重振資金`}
              </button>
            ) : null}
          </div>
        </div>
      </header>

      <div className="border-b border-slate-800/80 bg-[#121C33]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 text-sm">
          <div className="flex flex-wrap items-center gap-3">
            <div className="h-14 w-[42px] overflow-hidden rounded-lg ring-1 ring-amber-400/70">
              <img
                src={selectedProtagonist.avatar}
                alt={playerName}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover ${selectedProtagonist.avatarClass}`}
              />
            </div>
            <div>
              <label className="sr-only" htmlFor="player-name-input">
                玩家暱稱
              </label>
              <input
                id="player-name-input"
                type="text"
                maxLength={14}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                className="w-36 rounded-lg border border-slate-700 bg-[#0B1221] px-2.5 py-1 text-sm font-bold text-white focus:border-amber-400 focus:outline-none"
              />
              {liveActiveAccount && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-400">@{liveActiveAccount.username}</span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 font-bold text-slate-200">
                    {liveActiveAccount.educationLevel}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-black ${
                      liveActiveAccount.studyStatus === '正在就讀'
                        ? 'bg-sky-500/20 text-sky-300'
                        : 'bg-emerald-500/20 text-emerald-300'
                    }`}
                  >
                    <GraduationCap className="h-3 w-3" />
                    {liveActiveAccount.studyStatus}
                  </span>
                  <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">
                    {liveActiveAccount.gender}
                  </span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-amber-400" />
              <span className="text-xs text-slate-400">持有現金</span>
              <span
                className={`font-mono-num text-lg font-black ${
                  isBankrupt
                    ? 'text-rose-400'
                    : belowMinBossFee
                      ? 'text-orange-300'
                      : 'text-amber-400'
                }`}
              >
                ${cash.toLocaleString()}
              </span>
              {isBankrupt ? (
                <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-bold text-rose-300">
                  已破產
                </span>
              ) : (
                belowMinBossFee && (
                  <span className="rounded bg-orange-500/20 px-1.5 py-0.5 text-[11px] font-bold text-orange-200">
                    低於最低入場 $${minBossEntryFee}
                  </span>
                )
              )}
            </div>

            {cash < GAME_CONFIG.RESCUE_CASH && (
              <button
                type="button"
                onClick={handleClaimRescue}
                className="text-xs font-bold text-emerald-400 hover:underline whitespace-nowrap shrink-0"
              >
                {isBankrupt
                  ? `領取 $${GAME_CONFIG.RESCUE_CASH.toLocaleString()} 重振資金`
                  : `補齊資金至 $${GAME_CONFIG.RESCUE_CASH.toLocaleString()}`}
              </button>
            )}

            {confirmReset ? (
              <div className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/60 bg-rose-950/60 px-2.5 py-1 text-xs">
                <button
                  type="button"
                  onClick={handleResetAllState}
                  className="font-black text-rose-300 hover:text-white whitespace-nowrap shrink-0"
                >
                  確定重製全部？
                </button>
                <span className="text-slate-500">/</span>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="font-semibold text-slate-300 hover:text-white whitespace-nowrap shrink-0"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-300 transition-colors hover:border-rose-500/50 hover:text-rose-300 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{resetToast ? '已重製狀態' : '重製所有狀態'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleToggleMute}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? '靜音中' : '音效開啟'}</span>
            </button>
          </div>
        </div>
      </div>

      <main className="pb-12">
        {activeTab === 'BOSS' && (
          <div className="mx-auto max-w-6xl px-4 pt-6">
            <div className="relative overflow-hidden rounded-2xl border border-slate-700/70 bg-[#162038]">
              <img
                src={STAGE_BG_IMAGE}
                alt="知識王舞台"
                referrerPolicy="no-referrer"
                className="absolute inset-0 h-full w-full object-cover opacity-40"
              />
              <div className="relative flex flex-col items-center justify-between gap-6 bg-gradient-to-r from-[#0B1221]/95 via-[#0B1221]/85 to-[#0B1221]/55 p-6 sm:flex-row sm:p-8">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-amber-300">
                    限時 5 秒快答 · 連對加成 · 漸進關卡挑戰
                  </p>
                  <h1
                    className="mt-2 text-3xl font-black text-white sm:text-4xl"
                    style={{ textWrap: 'balance' }}
                  >
                    知識對決舞台，展現你的極速反應！
                  </h1>
                  <p className="mt-2 max-w-xl text-sm text-slate-300">
                    從{PROTAGONIST_ROLES.length}位日系風格主角中挑選分身，依序迎戰從校園社團、占星量子到終極 99% 隨機王座的 {BOSS_PROFILES.length} 大關卡，靠連續答對累積優勢並解鎖更高殿堂！
                  </p>

                  {/* Protagonist Selector */}
                  <div className="mt-5">
                    <div className="mb-2 flex items-center justify-between text-xs">
                      <span className="font-bold text-slate-300">
                        選擇出戰主角（{PROTAGONIST_ROLES.length} 位角色任選）
                      </span>
                      <span className="font-semibold text-amber-300">
                        {selectedProtagonist.name} · {selectedProtagonist.tagline}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-6 sm:max-w-2xl">
                      {resolvedProtagonists.map((role) => {
                        const isSelected = role.id === selectedProtagonist.id;
                        return (
                          <button
                            key={role.id}
                            type="button"
                            onClick={() => handleSelectProtagonist(role.id)}
                            className={`group flex flex-col items-center overflow-hidden rounded-xl border p-1.5 text-center transition-all ${
                              isSelected
                                ? 'border-amber-400 bg-amber-400/15 shadow-lg shadow-amber-500/15'
                                : 'border-slate-700/80 bg-[#0E1629]/90 hover:border-slate-500'
                            }`}
                          >
                            <div className="aspect-[3/4] w-full overflow-hidden rounded-lg">
                              <img
                                src={role.avatar}
                                alt={role.name}
                                referrerPolicy="no-referrer"
                                className={`h-full w-full object-cover ${role.avatarClass}`}
                              />
                            </div>
                            <span
                              className={`mt-1.5 truncate text-[11px] font-black ${
                                isSelected ? 'text-amber-300' : 'text-slate-200 group-hover:text-white'
                              }`}
                            >
                              {role.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="shrink-0 overflow-hidden rounded-2xl border-2 border-amber-400/70 bg-[#0E1629] shadow-2xl">
                  <div className="h-64 w-[192px] overflow-hidden">
                    <img
                      src={selectedProtagonist.avatar}
                      alt={playerName}
                      referrerPolicy="no-referrer"
                      className={`h-full w-full object-cover ${selectedProtagonist.avatarClass}`}
                    />
                  </div>
                  <div className="border-t border-slate-800 bg-[#0E1629]/95 px-3 py-2 text-center">
                    <div className="text-xs font-black text-white">{playerName}</div>
                    <div className="text-[11px] text-amber-300">{selectedProtagonist.tagline}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-xl font-black text-white">知識系關主對戰（共 {BOSS_PROFILES.length} 關）</h2>
              <span className="text-xs text-slate-400">
                起始資金 $500 · 答對率 65%–99% 漸進、浮動與最終隨機挑戰 · 勝出一關解鎖下一關
              </span>
            </div>

            <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {BOSS_PROFILES.map((boss) => {
                const stats = bossStats[boss.id] ?? {
                  wins: 0,
                  losses: 0,
                  spankedBoss: 0,
                  spankedByBoss: 0,
                };
                const currentBossCash = getRecordedBossCash(boss);
                const bossCashDelta = currentBossCash - boss.startingCash;
                const effectiveAccuracy = resolveBossAccuracy(boss, assetOverrides);
                const isFluctuating =
                  typeof boss.accuracyMin === 'number' &&
                  typeof boss.accuracyMax === 'number' &&
                  typeof assetOverrides[boss.id]?.accuracy !== 'number';
                const resolvedTexts = resolveCharacterTexts(boss.id, assetOverrides);
                const reqBoss = boss.unlockRequirementBossId
                  ? BOSS_PROFILES.find((b) => b.id === boss.unlockRequirementBossId) ?? null
                  : null;
                const isUnlocked = !reqBoss || (bossStats[reqBoss.id]?.wins ?? 0) > 0;
                const canAfford = cash >= boss.entryFee;

                // Top-Left: Combat Outcome Badge (勝負戰績)
                let leftLabel = '初見挑戰';
                let leftStyle = 'bg-slate-900/85 text-slate-300 border border-slate-700/80';
                if (!isUnlocked) {
                  leftLabel = `第 ${boss.stageNumber} 關未解鎖`;
                  leftStyle = 'bg-slate-950/90 text-slate-400 border border-slate-700';
                } else if (stats.wins > 0 && stats.losses === 0) {
                  leftLabel = `連勝制霸 ${stats.wins}場`;
                  leftStyle = 'bg-amber-400 text-slate-950';
                } else if (stats.wins > 0 || stats.losses > 0) {
                  leftLabel = `${stats.wins}勝 ${stats.losses}敗`;
                  leftStyle =
                    stats.wins >= stats.losses
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-slate-800/95 text-rose-300 border border-rose-500/50';
                }

                return (
                  <div
                    key={boss.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-2xl border bg-[#162038] transition-transform ${
                      isUnlocked
                        ? 'border-slate-700/80 hover:-translate-y-0.5'
                        : 'border-slate-800/90 opacity-90'
                    }`}
                  >
                    <div>
                      <div className="relative aspect-[3/4] w-full overflow-hidden bg-slate-900">
                        {boss.isRandomMirrorStage && !assetOverrides[boss.id]?.AVATAR?.image ? (
                          <div
                            className={`relative h-full w-full ${!isUnlocked ? 'grayscale-[45%] brightness-65' : ''}`}
                          >
                            <div className="grid h-full w-full grid-cols-2 grid-rows-2 gap-0.5 bg-slate-950">
                              <img
                                src={resolveBossAssetsWithOverrides('boss_queen', assetOverrides).avatar}
                                alt="知識女王"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover object-top opacity-80"
                              />
                              <img
                                src={resolveBossAssetsWithOverrides('boss_luna', assetOverrides).avatar}
                                alt="月城露娜"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover object-top opacity-80"
                              />
                              <img
                                src={resolveBossAssetsWithOverrides('boss_reina', assetOverrides).avatar}
                                alt="九條玲奈"
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover object-top opacity-80"
                              />
                              <img
                                src={selectedProtagonist.avatar}
                                alt={selectedProtagonist.name}
                                referrerPolicy="no-referrer"
                                className="h-full w-full object-cover object-top opacity-80"
                              />
                            </div>
                            <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-t from-[#0B1221]/90 via-[#0B1221]/45 to-[#0B1221]/35 p-3 text-center">
                              <span className="rounded-lg border border-amber-400/70 bg-amber-400/20 px-3 py-1 text-xs font-black text-amber-300 shadow-lg backdrop-blur-sm">
                                隨機抽選關主／主角
                              </span>
                              <span className="mt-2 font-mono-num text-2xl font-black text-white drop-shadow">
                                99% 極限對決
                              </span>
                            </div>
                          </div>
                        ) : (
                          <img
                            src={resolveBossAssetsWithOverrides(boss.id, assetOverrides).avatar}
                            alt={boss.name}
                            referrerPolicy="no-referrer"
                            className={`h-full w-full object-cover transition-all ${
                              resolveBossAssetsWithOverrides(boss.id, assetOverrides).avatarClass
                            } ${!isUnlocked ? 'grayscale-[45%] brightness-65' : ''}`}
                          />
                        )}

                        {/* Top-Left Combat Record */}
                        <div
                          className={`absolute left-2.5 top-2.5 rounded-md px-2 py-1 text-[11px] font-black shadow ${leftStyle}`}
                        >
                          {leftLabel}
                        </div>

                        {/* Top-Right Punishment Records (Never Merged) */}
                        {(stats.spankedBoss > 0 || stats.spankedByBoss > 0) && (
                          <div className="absolute right-2.5 top-2.5 flex flex-col items-end gap-1.5">
                            {stats.spankedBoss > 0 && (
                              <div className="rounded-md bg-emerald-500 px-2 py-1 text-[11px] font-black text-slate-950 shadow">
                                親手打屁股 ×{stats.spankedBoss}
                              </div>
                            )}
                            {stats.spankedByBoss > 0 && (
                              <div className="rounded-md bg-rose-500 px-2 py-1 text-[11px] font-black text-white shadow">
                                曾被打屁股 ×{stats.spankedByBoss}
                              </div>
                            )}
                          </div>
                        )}

                        {!isUnlocked && reqBoss && (
                          <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-1.5 bg-slate-950/85 px-3 py-2 text-xs font-bold text-slate-200 backdrop-blur-sm">
                            <Lock className="h-3.5 w-3.5 text-amber-400" />
                            <span>擊敗「{reqBoss.name}」後開放</span>
                          </div>
                        )}
                      </div>

                      <div className="p-4">
                        <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                          <span>
                            第 {boss.stageNumber} 關 · {boss.city}
                          </span>
                          <span
                            className={`tabular-nums ${
                              isFluctuating
                                ? 'font-bold text-sky-300'
                                : boss.isRandomMirrorStage
                                  ? 'font-bold text-amber-300'
                                  : ''
                            }`}
                          >
                            {isFluctuating
                              ? `浮動 ${Math.round((boss.accuracyMin ?? 0.7) * 100)}–${Math.round((boss.accuracyMax ?? 0.99) * 100)}%`
                              : `答題準確率 ${Math.round(effectiveAccuracy * 100)}%`}
                          </span>
                        </div>
                        <h3 className="mt-1 text-lg font-black text-white">
                          {boss.name} · {boss.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                          「{resolvedTexts.catchphrase}」
                        </p>
                      </div>
                    </div>

                    <div className="border-t border-slate-800 p-4">
                      <div className="mb-3 flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-400">入場押注 / 關主資金</span>
                        <span className="font-mono-num font-bold text-amber-400 text-right">
                          ${boss.entryFee.toLocaleString()} /{' '}
                          <span
                            className={
                              currentBossCash === 0
                                ? 'text-rose-400'
                                : bossCashDelta > 0
                                  ? 'text-emerald-300'
                                  : bossCashDelta < 0
                                    ? 'text-sky-300'
                                    : 'text-amber-400'
                            }
                          >
                            ${currentBossCash.toLocaleString()}
                          </span>
                          {currentBossCash === 0 && (
                            <span className="ml-1 text-[10px] font-medium text-slate-400">
                              (下戰重振 ${boss.startingCash.toLocaleString()})
                            </span>
                          )}
                        </span>
                      </div>
                      {isUnlocked && !canAfford && (
                        <div
                          className={`mb-2.5 rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold leading-snug ${
                            isBankrupt
                              ? 'border-rose-500/40 bg-rose-950/40 text-rose-200'
                              : 'border-amber-500/35 bg-amber-950/35 text-amber-200'
                          }`}
                        >
                          {isBankrupt
                            ? '目前現金 $0（已破產歸零），請先於上方領取重振資金。'
                            : cash < GAME_CONFIG.RESCUE_CASH
                              ? `資金不足（需 $${boss.entryFee.toLocaleString()}，尚差 $${(boss.entryFee - cash).toLocaleString()}）；可挑戰低門檻關主或補齊資金。`
                              : `目前現金不足（需 $${boss.entryFee.toLocaleString()}，尚差 $${(boss.entryFee - cash).toLocaleString()}）；請先累積獎金再戰。`}
                        </div>
                      )}
                      <button
                        type="button"
                        disabled={!isUnlocked || !canAfford}
                        onClick={() => startBossMatch(boss)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-sm font-black text-slate-950 transition-colors hover:bg-amber-300 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                      >
                        {!isUnlocked && reqBoss ? (
                          <>
                            <Lock className="h-4 w-4" />
                            <span>需先擊敗「{reqBoss.name}」解鎖</span>
                          </>
                        ) : (
                          <>
                            <Swords className="h-4 w-4" />
                            <span>
                              {canAfford
                                ? `押 $${boss.entryFee.toLocaleString()} 挑戰`
                                : isBankrupt
                                  ? '已破產（$0），無法挑戰'
                                  : `資金不足（尚差 $${(boss.entryFee - cash).toLocaleString()}）`}
                            </span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {activeTab === 'MULTIPLAYER' && (
          <div className="mx-auto max-w-4xl px-4 pt-6">
            <div className="rounded-2xl border border-slate-700/80 bg-[#162038] p-6 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-2xl font-black text-white">真人即時連線對戰</h2>
                    <span className="rounded-md border border-amber-400/50 bg-amber-400/15 px-2.5 py-0.5 text-xs font-black text-amber-300">
                      尚未開放
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-slate-300">
                    多人即時連線配對功能目前尚未開放，敬請期待！
                  </p>
                </div>
                <div className="text-right text-xs">
                  <div className="flex items-center justify-end gap-2 font-bold text-amber-300">
                    <Lock className="h-3.5 w-3.5" />
                    <span>功能尚未開放</span>
                  </div>
                  <div className="mt-1 text-slate-400">請先體驗單人關主挑戰模式</div>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-400/40 bg-amber-950/30 p-4">
                <div className="flex items-start gap-3 text-sm text-amber-100">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                  <div>
                    <div className="font-black text-amber-300">連線對戰尚未開放</div>
                    <p className="mt-0.5 text-xs leading-relaxed text-amber-100/85">
                      目前真人即時配對與私人好友房暫未對外開放，所有連線按鈕已暫時鎖定。歡迎前往「關主挑戰」迎戰共 {BOSS_PROFILES.length} 關的知識關主與終極試煉！
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('BOSS')}
                  className="shrink-0 rounded-xl bg-amber-400 px-4 py-2 text-xs font-black text-slate-950 transition-colors hover:bg-amber-300"
                >
                  前往關主挑戰
                </button>
              </div>

              <div className="mt-6 opacity-50 pointer-events-none select-none">
                <label className="text-xs font-bold text-slate-400">本局入場賭注（尚未開放）</label>
                <div className="mt-2 grid grid-cols-3 gap-3">
                  {GAME_CONFIG.STAKE_OPTIONS.map((stake) => (
                    <button
                      key={stake}
                      type="button"
                      disabled
                      className="rounded-xl border border-slate-700 bg-[#0E1629] py-3 font-mono-num text-base font-black text-slate-400"
                    >
                      ${stake}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-6 grid gap-4 opacity-50 pointer-events-none select-none md:grid-cols-2">
                <div className="rounded-xl border border-slate-700/70 bg-[#0E1629] p-5">
                  <h3 className="text-base font-black text-white">配對或建立房間</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    公開配對與私人好友房功能目前尚未開放。
                  </p>
                  <div className="mt-4 space-y-2.5">
                    <button
                      type="button"
                      disabled
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-700 px-4 py-3 text-sm font-black text-slate-400"
                    >
                      <Users className="h-4 w-4" />
                      <span>快速配對公開對戰（尚未開放）</span>
                    </button>
                    <button
                      type="button"
                      disabled
                      className="w-full rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-bold text-slate-400"
                    >
                      建立私人好友房（尚未開放）
                    </button>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-700/70 bg-[#0E1629] p-5">
                  <h3 className="text-base font-black text-white">輸入房號加入好友</h3>
                  <p className="mt-1 text-xs text-slate-400">
                    房間代碼加入功能目前尚未開放。
                  </p>
                  <div className="mt-4 flex gap-2">
                    <input
                      type="text"
                      disabled
                      placeholder="尚未開放"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      className="flex-1 rounded-xl border border-slate-700 bg-[#162038] px-4 py-3 font-mono-num text-lg font-black uppercase tracking-widest text-slate-500 placeholder:text-sm placeholder:tracking-normal placeholder:text-slate-500"
                    />
                    <button
                      type="button"
                      disabled
                      className="rounded-xl bg-slate-700 px-5 py-3 text-sm font-black text-slate-400 whitespace-nowrap"
                    >
                      尚未開放
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'GALLERY' && (
          <PunishmentGallery
            unlocked={galleryUnlocked}
            onUnlock={() => setGalleryUnlocked(true)}
            onLock={() => setGalleryUnlocked(false)}
            bossStats={bossStats}
            assetOverrides={assetOverrides}
            onUpdateSlot={handleUpdateAssetSlot}
            onUpdateTexts={handleUpdateCharacterTexts}
            onUpdateBossAccuracy={handleUpdateBossAccuracy}
            onResetSlot={handleResetAssetSlot}
            onResetCharacter={handleResetCharacterAssets}
            onResetAllOverrides={handleResetAllAssetOverrides}
            onOpenAdminPortal={() => setAdminPortalOpen(true)}
          />
        )}

        {activeTab === 'RULES' && <RulesAndHostingGuide />}

        {activeTab === 'HISTORY' && (
          <div className="mx-auto max-w-4xl space-y-6 px-4 pt-6">
            <div className="rounded-2xl border border-slate-700/80 bg-[#162038] p-6">
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-2">
                  <History className="h-5 w-5 text-amber-400" />
                  <h2 className="text-xl font-black text-white">永久對戰與破產懲罰戰績簿</h2>
                </div>
                <span className="text-xs text-slate-400">戰績永久保存（不可刪除）</span>
              </div>

              {history.length === 0 ? (
                <div className="py-12 text-center text-sm text-slate-400">
                  目前還沒有對戰紀錄，快去挑戰關主吧！
                </div>
              ) : (
                <div className="mt-4 divide-y divide-slate-800">
                  {history.map((item) => (
                    <div key={item.id} className="space-y-1.5 py-3.5 text-sm">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-mono-num text-xs text-slate-400">
                            {item.timestamp}
                          </span>
                          <span className="text-xs text-slate-400">{item.mode}</span>
                          <span className="font-bold text-white">vs {item.opponentName}</span>
                          {item.bankruptPunished && (
                            <span
                              className={`text-xs font-black ${
                                item.result === 'WIN' ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {item.result === 'WIN'
                                ? `· 打「${item.opponentName}」屁股`
                                : `· 被「${item.opponentName}」打屁股`}
                              {item.isUltimatePunishment ? '（終極懲罰）' : ''}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-4">
                          <span
                            className={`font-bold ${
                              item.result === 'WIN'
                                ? 'text-emerald-400'
                                : item.result === 'LOSS'
                                  ? 'text-rose-400'
                                  : 'text-slate-300'
                            }`}
                          >
                            {item.result === 'WIN' ? '勝出' : item.result === 'LOSS' ? '落敗' : '平手'}
                          </span>
                          <span className="font-mono-num text-xs text-amber-400">
                            結算餘額 ${item.cashAfter.toLocaleString()}
                          </span>
                        </div>
                      </div>
                      <p className="text-xs text-slate-300">
                        嘲諷評語：{item.tauntComment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <PunishmentSummaryTable bossStats={bossStats} mpStats={mpStats} />
          </div>
        )}
      </main>

      <AdminPortalModal
        open={adminPortalOpen}
        googleUser={googleUser}
        hasGoogleToken={hasGoogleToken}
        sheetInfo={sheetInfo}
        sheetPlayers={sheetPlayers}
        sheetMatchLogs={sheetMatchLogs}
        localAccounts={localAccounts}
        onClose={() => setAdminPortalOpen(false)}
        onSheetInfoChange={setSheetInfo}
        onSheetPlayersLoaded={setSheetPlayers}
        onSheetMatchLogsLoaded={setSheetMatchLogs}
        onLocalAccountsChange={handleLocalAccountsChange}
        requestSheetConfirm={requestSheetConfirm}
      />

      <SheetConfirmModal
        request={pendingSheetConfirm}
        busy={confirmBusy}
        error={confirmError}
        onCancel={() => {
          setConfirmError(null);
          setPendingSheetConfirm(null);
        }}
        onConfirm={handleConfirmSheetAction}
      />
    </div>
  );
}
