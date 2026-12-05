import { getApp, getApps, initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { BOSS_PROFILES, GAME_CONFIG, type BossRecordStats } from '../shared/gameData';
import { getProtagonistById } from '../clientAssets';

export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
export const DEFAULT_SHEET_TAB_NAME = '玩家統計比較';
export const SHEET_LINK_STORAGE_KEY = 'quiz_bankrupt_sheet_link_v1';
export const LOCAL_ACCOUNTS_STORAGE_KEY = 'quiz_bankrupt_local_accounts_v1';
export const PLAYER_SYNC_URL_STORAGE_KEY = 'quiz_bankrupt_apps_script_url_v1';

export const OWNER_ADMIN_EMAIL =
  (import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.trim().toLowerCase() ||
  'chihlee97@gmail.com';

export const EDUCATION_LEVELS = [
  '國小',
  '國中',
  '高中職',
  '大學',
  '大學以上',
] as const;
export type EducationLevel = (typeof EDUCATION_LEVELS)[number];

export const STUDY_STATUSES = ['正在就讀', '已經畢業'] as const;
export type StudyStatus = (typeof STUDY_STATUSES)[number];

export const GENDER_OPTIONS = ['生理男', '生理女'] as const;
export type GenderOption = (typeof GENDER_OPTIONS)[number];

export interface SheetMatchRecord {
  id: string;
  timestamp: string;
  mode: '關主挑戰' | '真人連線';
  opponentName: string;
  result: 'WIN' | 'LOSS' | 'TIE';
  bankruptPunished: boolean;
  cashAfter: number;
  tauntComment: string;
}

export interface PlayerAccountRecord {
  username: string;
  passwordHash: string;
  nickname: string;
  educationLevel: EducationLevel;
  studyStatus: StudyStatus;
  gender: GenderOption;
  selectedProtagonistId: string;
  cash: number;
  totalWins: number;
  totalLosses: number;
  totalSpankedBoss: number;
  totalSpankedByBoss: number;
  highestUnlockedStage: number;
  bossCashMap: Record<string, number>;
  bossStats: Record<string, BossRecordStats>;
  history: SheetMatchRecord[];
  createdAt: string;
  updatedAt: string;
  rowIndex?: number;
}

export interface SheetConnectionInfo {
  spreadsheetId: string;
  title: string;
  sheetName: string;
  spreadsheetUrl: string;
}

// Clean human-readable spreadsheet columns for the owner (no password hashes).
export const SHEET_HEADERS = [
  '帳號',
  '暱稱',
  '學歷',
  '就學狀態',
  '性別',
  '出戰角色',
  '目前現金',
  '總勝場',
  '總敗場',
  '勝率',
  '打屁股次數',
  '被打屁股次數',
  '最高突破關卡',
  '建立時間',
  '最後更新時間',
] as const;

// OAuth access token is kept strictly in JS memory (never localStorage/sessionStorage).
let cachedAccessToken: string | null = null;
type AuthListener = (user: User | null, hasToken: boolean) => void;
const authListeners = new Set<AuthListener>();

function getFirebaseAuthInstance(): Auth {
  const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
  return getAuth(app);
}

function notifyAuthListeners(explicitUser?: User | null): void {
  const auth = getFirebaseAuthInstance();
  const user = explicitUser !== undefined ? explicitUser : auth.currentUser;
  const hasToken = Boolean(user && cachedAccessToken);
  for (const listener of authListeners) {
    listener(user, hasToken);
  }
}

export function getCachedGoogleAccessToken(): string | null {
  return cachedAccessToken;
}

export function isAuthorizedOwnerEmail(email: string | null | undefined): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === OWNER_ADMIN_EMAIL;
}

export function subscribeGoogleAuth(onUserChange: AuthListener): () => void {
  const auth = getFirebaseAuthInstance();
  authListeners.add(onUserChange);
  const unsub = onAuthStateChanged(auth, (user) => {
    if (!user) {
      cachedAccessToken = null;
    }
    notifyAuthListeners(user);
  });
  return () => {
    authListeners.delete(onUserChange);
    unsub();
  };
}

export async function signInWithGoogleSheets(): Promise<{ user: User; accessToken: string }> {
  const auth = getFirebaseAuthInstance();
  const provider = new GoogleAuthProvider();
  provider.addScope(SHEETS_SCOPE);
  provider.setCustomParameters({
    prompt: 'consent',
  });

  const result = await signInWithPopup(auth, provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken ?? null;
  if (!token) {
    throw new Error('未能取得 Google 試算表存取授權，請重新登入並勾選試算表權限。');
  }
  cachedAccessToken = token;
  notifyAuthListeners(result.user);
  return { user: result.user, accessToken: token };
}

export async function signOutGoogleSheets(): Promise<void> {
  cachedAccessToken = null;
  const auth = getFirebaseAuthInstance();
  await signOut(auth);
  notifyAuthListeners(null);
}

export function parseSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }
  if (/^[a-zA-Z0-9-_]{15,120}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

export class SheetsApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

async function sheetsFetch<T>(
  url: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });

  if (res.status === 401) {
    cachedAccessToken = null;
    notifyAuthListeners();
    throw new SheetsApiError(401, 'Google 授權已過期，請重新點擊 Google 登入按鈕。');
  }

  if (!res.ok) {
    let detail = `試算表 API 發生錯誤（HTTP ${res.status}）`;
    try {
      const errBody = (await res.json()) as { error?: { message?: string } };
      if (errBody?.error?.message) {
        detail = errBody.error.message;
      }
    } catch {
      // Ignore parse error
    }
    throw new SheetsApiError(res.status, detail);
  }

  return (await res.json()) as T;
}

function sanitizeSheetCellText(value: string): string {
  const str = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function normalizeEducationLevel(raw: string): EducationLevel {
  if ((EDUCATION_LEVELS as readonly string[]).includes(raw)) {
    return raw as EducationLevel;
  }
  if (raw === '碩士' || raw === '博士') return '大學以上';
  if (raw === '專科') return '大學';
  return '大學';
}

function normalizeStudyStatus(raw: string): StudyStatus {
  return (STUDY_STATUSES as readonly string[]).includes(raw)
    ? (raw as StudyStatus)
    : '正在就讀';
}

function normalizeGender(raw: string): GenderOption {
  if (raw === '男性' || raw === '生理男') return '生理男';
  if (raw === '女性' || raw === '生理女') return '生理女';
  return '生理女';
}

export function computeHighestUnlockedStage(bossStats: Record<string, BossRecordStats>): number {
  let highest = 1;
  for (const boss of BOSS_PROFILES) {
    const unlocked =
      !boss.unlockRequirementBossId ||
      (bossStats[boss.unlockRequirementBossId]?.wins ?? 0) > 0;
    if (unlocked) {
      highest = Math.max(highest, boss.stageNumber);
    }
  }
  return highest;
}

export function computeAggregateStats(
  bossStats: Record<string, BossRecordStats>,
): {
  totalWins: number;
  totalLosses: number;
  totalSpankedBoss: number;
  totalSpankedByBoss: number;
} {
  let totalWins = 0;
  let totalLosses = 0;
  let totalSpankedBoss = 0;
  let totalSpankedByBoss = 0;
  for (const stat of Object.values(bossStats)) {
    totalWins += Number(stat?.wins ?? 0);
    totalLosses += Number(stat?.losses ?? 0);
    totalSpankedBoss += Number(stat?.spankedBoss ?? 0);
    totalSpankedByBoss += Number(stat?.spankedByBoss ?? 0);
  }
  return { totalWins, totalLosses, totalSpankedBoss, totalSpankedByBoss };
}

function formatWinRateText(wins: number, losses: number): string {
  const total = wins + losses;
  if (total <= 0) return '0%';
  return `${Math.round((wins / total) * 100)}%`;
}

function serializeRecordToCleanRow(record: PlayerAccountRecord): (string | number)[] {
  const hasDetailStats = Object.keys(record.bossStats ?? {}).length > 0;
  const agg = hasDetailStats
    ? computeAggregateStats(record.bossStats)
    : {
        totalWins: record.totalWins,
        totalLosses: record.totalLosses,
        totalSpankedBoss: record.totalSpankedBoss,
        totalSpankedByBoss: record.totalSpankedByBoss,
      };
  const highestStage = hasDetailStats
    ? computeHighestUnlockedStage(record.bossStats)
    : Math.max(1, record.highestUnlockedStage || 1);
  const roleName = getProtagonistById(record.selectedProtagonistId).name;

  return [
    sanitizeSheetCellText(record.username),
    sanitizeSheetCellText(record.nickname),
    record.educationLevel,
    record.studyStatus,
    record.gender,
    roleName,
    Math.max(0, Math.round(record.cash)),
    agg.totalWins,
    agg.totalLosses,
    formatWinRateText(agg.totalWins, agg.totalLosses),
    agg.totalSpankedBoss,
    agg.totalSpankedByBoss,
    highestStage,
    record.createdAt,
    record.updatedAt,
  ];
}

function parseCleanRowToRecord(row: unknown[], rowIndex: number): PlayerAccountRecord | null {
  const username = String(row[0] ?? '').trim();
  if (!username) return null;

  const nickname = String(row[1] ?? username).trim() || username;
  const educationLevel = normalizeEducationLevel(String(row[2] ?? ''));
  const studyStatus = normalizeStudyStatus(String(row[3] ?? ''));
  const gender = normalizeGender(String(row[4] ?? ''));
  const roleLabel = String(row[5] ?? '').trim();
  const parsedCash = Number(row[6]);
  const cash = Number.isFinite(parsedCash)
    ? Math.max(0, Math.round(parsedCash))
    : GAME_CONFIG.INITIAL_CASH;
  const totalWins = Math.max(0, Number(row[7] ?? 0) || 0);
  const totalLosses = Math.max(0, Number(row[8] ?? 0) || 0);
  const totalSpankedBoss = Math.max(0, Number(row[10] ?? 0) || 0);
  const totalSpankedByBoss = Math.max(0, Number(row[11] ?? 0) || 0);
  const highestUnlockedStage = Math.max(1, Number(row[12] ?? 1) || 1);

  return {
    username,
    passwordHash: '',
    nickname,
    educationLevel,
    studyStatus,
    gender,
    selectedProtagonistId: roleLabel || 'protag_1',
    cash,
    totalWins,
    totalLosses,
    totalSpankedBoss,
    totalSpankedByBoss,
    highestUnlockedStage,
    bossCashMap: {},
    bossStats: {},
    history: [],
    createdAt: String(row[13] ?? ''),
    updatedAt: String(row[14] ?? ''),
    rowIndex,
  };
}

function buildRange(sheetName: string, cellRange: string): string {
  const escapedName = sheetName.replace(/'/g, "''");
  return `'${escapedName}'!${cellRange}`;
}

interface SpreadsheetMetadataResponse {
  properties?: { title?: string };
  sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
}

export async function getSpreadsheetMetadata(
  token: string,
  spreadsheetId: string,
): Promise<SheetConnectionInfo> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}?fields=properties.title,sheets.properties`;

  const meta = await sheetsFetch<SpreadsheetMetadataResponse>(url, token);
  const title = meta.properties?.title?.trim() || '超級智慧王玩家統計表';
  const tabs = (meta.sheets ?? [])
    .map((s) => s.properties?.title?.trim())
    .filter((t): t is string => Boolean(t));

  if (tabs.length === 0) {
    throw new Error('該試算表內沒有可用的工作表分頁。');
  }

  const chosenTab = tabs.includes(DEFAULT_SHEET_TAB_NAME) ? DEFAULT_SHEET_TAB_NAME : tabs[0];

  return {
    spreadsheetId,
    title,
    sheetName: chosenTab,
    spreadsheetUrl: `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`,
  };
}

export async function createStatsSpreadsheet(
  token: string,
  title: string,
): Promise<SheetConnectionInfo> {
  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl?: string;
    properties?: { title?: string };
  }>('https://sheets.googleapis.com/v4/spreadsheets', token, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: title.trim() || '超級智慧王－玩家統計比較表',
      },
      sheets: [
        {
          properties: {
            title: DEFAULT_SHEET_TAB_NAME,
          },
        },
      ],
    }),
  });

  const spreadsheetId = created.spreadsheetId;
  await writeSheetHeaders(token, spreadsheetId, DEFAULT_SHEET_TAB_NAME);

  return {
    spreadsheetId,
    title: created.properties?.title || title,
    sheetName: DEFAULT_SHEET_TAB_NAME,
    spreadsheetUrl:
      created.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`,
  };
}

export async function writeSheetHeaders(
  token: string,
  spreadsheetId: string,
  sheetName: string,
): Promise<void> {
  const range = encodeURIComponent(buildRange(sheetName, 'A1:O1'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}?valueInputOption=RAW`;

  await sheetsFetch(url, token, {
    method: 'PUT',
    body: JSON.stringify({
      values: [[...SHEET_HEADERS]],
    }),
  });
}

export async function checkHeadersNeedInit(
  token: string,
  spreadsheetId: string,
  sheetName: string,
): Promise<boolean> {
  const range = encodeURIComponent(buildRange(sheetName, 'A1:O1'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}`;
  const resp = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const firstRow = resp.values?.[0] ?? [];
  return String(firstRow[0] ?? '').trim() !== SHEET_HEADERS[0] || String(firstRow[1] ?? '').trim() !== SHEET_HEADERS[1];
}

export async function fetchAllSheetPlayers(
  token: string,
  spreadsheetId: string,
  sheetName: string,
): Promise<PlayerAccountRecord[]> {
  const range = encodeURIComponent(buildRange(sheetName, 'A2:O5000'));
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}/values/${range}`;

  const resp = await sheetsFetch<{ values?: unknown[][] }>(url, token);
  const rows = resp.values ?? [];
  const records: PlayerAccountRecord[] = [];
  for (let i = 0; i < rows.length; i++) {
    const parsed = parseCleanRowToRecord(rows[i], i + 2);
    if (parsed) records.push(parsed);
  }
  return records;
}

export async function upsertPlayersToSheet(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  playersToSync: PlayerAccountRecord[],
): Promise<PlayerAccountRecord[]> {
  const needHeaders = await checkHeadersNeedInit(token, spreadsheetId, sheetName);
  if (needHeaders) {
    await writeSheetHeaders(token, spreadsheetId, sheetName);
  }

  const existingRows = await fetchAllSheetPlayers(token, spreadsheetId, sheetName);
  const byUsername = new Map<string, PlayerAccountRecord>();
  for (const row of existingRows) {
    byUsername.set(row.username.toLowerCase(), row);
  }

  const rowsToAppend: (string | number)[][] = [];

  for (const player of playersToSync) {
    const match = byUsername.get(player.username.toLowerCase());
    if (match?.rowIndex) {
      const rowRange = encodeURIComponent(
        buildRange(sheetName, `A${match.rowIndex}:O${match.rowIndex}`),
      );
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId,
      )}/values/${rowRange}?valueInputOption=RAW`;
      await sheetsFetch(url, token, {
        method: 'PUT',
        body: JSON.stringify({
          values: [serializeRecordToCleanRow(player)],
        }),
      });
    } else {
      rowsToAppend.push(serializeRecordToCleanRow(player));
    }
  }

  if (rowsToAppend.length > 0) {
    const range = encodeURIComponent(buildRange(sheetName, 'A1:O1'));
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      spreadsheetId,
    )}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`;
    await sheetsFetch(url, token, {
      method: 'POST',
      body: JSON.stringify({
        values: rowsToAppend,
      }),
    });
  }

  return fetchAllSheetPlayers(token, spreadsheetId, sheetName);
}

export function exportPlayersToCsv(players: PlayerAccountRecord[], filenamePrefix = '超級智慧王_玩家統計'): void {
  const escapeCsvCell = (val: string | number): string => {
    const safe = sanitizeSheetCellText(String(val ?? ''));
    return `"${safe.replace(/"/g, '""')}"`;
  };

  const lines = [
    SHEET_HEADERS.map((h) => escapeCsvCell(h)).join(','),
    ...players.map((p) =>
      serializeRecordToCleanRow(p)
        .map((cell) => escapeCsvCell(cell))
        .join(','),
    ),
  ];

  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function mergePlayerLists(
  sheetPlayers: PlayerAccountRecord[],
  localPlayers: PlayerAccountRecord[],
): PlayerAccountRecord[] {
  const map = new Map<string, PlayerAccountRecord>();
  for (const p of sheetPlayers) {
    map.set(p.username.toLowerCase(), p);
  }
  for (const local of localPlayers) {
    const key = local.username.toLowerCase();
    const existing = map.get(key);
    if (!existing) {
      map.set(key, local);
      continue;
    }
    const localTime = Date.parse(local.updatedAt || '') || 0;
    const sheetTime = Date.parse(existing.updatedAt || '') || 0;
    const localMatches = local.totalWins + local.totalLosses;
    const sheetMatches = existing.totalWins + existing.totalLosses;
    if (localTime > sheetTime || localMatches > sheetMatches) {
      map.set(key, { ...local, rowIndex: existing.rowIndex });
    }
  }
  return Array.from(map.values());
}

export function saveLastSheetLink(info: SheetConnectionInfo | null): void {
  try {
    if (!info) {
      localStorage.removeItem(SHEET_LINK_STORAGE_KEY);
      return;
    }
    localStorage.setItem(SHEET_LINK_STORAGE_KEY, JSON.stringify(info));
  } catch {
    // Ignore storage error
  }
}

export function loadLastSheetLink(): SheetConnectionInfo | null {
  try {
    const raw = localStorage.getItem(SHEET_LINK_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SheetConnectionInfo>;
    if (parsed.spreadsheetId && parsed.sheetName) {
      return {
        spreadsheetId: parsed.spreadsheetId,
        title: parsed.title || '已連結的 Google 試算表',
        sheetName: parsed.sheetName,
        spreadsheetUrl:
          parsed.spreadsheetUrl ||
          `https://docs.google.com/spreadsheets/d/${encodeURIComponent(parsed.spreadsheetId)}/edit`,
      };
    }
  } catch {
    // Ignore storage error
  }
  return null;
}

export function loadLocalAccounts(): PlayerAccountRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is PlayerAccountRecord =>
        Boolean(item && typeof item === 'object' && typeof (item as PlayerAccountRecord).username === 'string'),
    );
  } catch {
    return [];
  }
}

export function saveLocalAccounts(accounts: PlayerAccountRecord[]): void {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

export function getPlayerSyncEndpoint(): string {
  const envUrl = (import.meta.env.VITE_PLAYER_SYNC_URL as string | undefined)?.trim();
  if (envUrl && /^https:\/\/script\.google\.com\//.test(envUrl)) {
    return envUrl;
  }
  try {
    const saved = localStorage.getItem(PLAYER_SYNC_URL_STORAGE_KEY)?.trim() ?? '';
    if (saved && /^https:\/\/script\.google\.com\//.test(saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return '';
}

export function savePlayerSyncEndpoint(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      localStorage.removeItem(PLAYER_SYNC_URL_STORAGE_KEY);
      return;
    }
    localStorage.setItem(PLAYER_SYNC_URL_STORAGE_KEY, trimmed);
  } catch {
    // Ignore storage errors
  }
}

// Optional cross-device sync via owner's Google Apps Script Web App URL (no Google login needed by players)
export async function syncPlayerToRemoteSheet(
  account: PlayerAccountRecord,
): Promise<void> {
  const endpoint = getPlayerSyncEndpoint();
  if (!endpoint) return;
  try {
    const row = serializeRecordToCleanRow(account);
    await fetch(endpoint, {
      method: 'POST',
      mode: 'no-cors',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'upsertStats',
        username: account.username,
        row,
      }),
    });
  } catch {
    // Fail silently so gameplay is never interrupted
  }
}

export const APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  var data = JSON.parse(e.postData.contents);
  if (data.action !== 'upsertStats' || !data.username || !Array.isArray(data.row)) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false }))
      .setMimeType(ContentService.MimeType.JSON);
  }
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('玩家統計比較') || ss.insertSheet('玩家統計比較');
  var headers = ['帳號','暱稱','學歷','就學狀態','性別','出戰角色','目前現金','總勝場','總敗場','勝率','打屁股次數','被打屁股次數','最高突破關卡','建立時間','最後更新時間'];
  if (sheet.getLastRow() === 0) sheet.appendRow(headers);
  var values = sheet.getRange(1, 1, Math.max(1, sheet.getLastRow()), 1).getValues();
  var targetRow = -1;
  for (var i = 1; i < values.length; i++) {
    if (String(values[i][0]).toLowerCase() === String(data.username).toLowerCase()) {
      targetRow = i + 1;
      break;
    }
  }
  if (targetRow > 0) {
    sheet.getRange(targetRow, 1, 1, headers.length).setValues([data.row]);
  } else {
    sheet.appendRow(data.row);
  }
  return ContentService.createTextOutput(JSON.stringify({ ok: true }))
    .setMimeType(ContentService.MimeType.JSON);
}`;
