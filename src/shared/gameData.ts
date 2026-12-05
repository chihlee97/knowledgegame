import { EXTRA_TRIVIA_QUESTIONS } from './extraTriviaQuestions.ts';

export type TriviaCategory =
  | '動漫電玩'
  | '宇宙天文'
  | '台灣美食'
  | '世界奇觀'
  | '生活妙招'
  | '音樂影視'
  | '科學奧秘'
  | '歷史秘辛'
  | '體育競技'
  | '財經邏輯';

export interface TriviaQuestion {
  id: string;
  category: TriviaCategory;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
}

export interface BossProfile {
  id: string;
  stageNumber: number;
  unlockRequirementBossId: string | null;
  name: string;
  title: string;
  city: string;
  entryFee: number;
  startingCash: number;
  accuracy: number;
  accuracyMin?: number;
  accuracyMax?: number;
  isRandomMirrorStage?: boolean;
  minReactionMs: number;
  maxReactionMs: number;
  catchphrase: string;
  punishLine: string;
  bankruptLine: string;
}

export interface BossRecordStats {
  wins: number;
  losses: number;
  spankedBoss: number;
  spankedByBoss: number;
  ultimateSpankedBoss?: number;
  ultimateSpankedByBoss?: number;
}

export interface SettlementDetail {
  scoreDiff: number;
  winnerMaxStreak: number;
  streakMultiplier: number;
  totalFine: number;
  correctDiff?: number;
  isUltimateDefeat?: boolean;
  ultimateReason?: 'CORRECT_DIFF' | 'FIVE_STREAK_BANKRUPT';
}

export const GAME_CONFIG = {
  INITIAL_CASH: 500,
  RESCUE_CASH: 500,
  QUESTIONS_PER_MATCH: 5,
  QUESTION_TIME_MS: 5000,
  MAX_PUNISH_HITS: 5,
  ULTIMATE_DEFEAT_STREAK: 5,
  SPECIAL_CORRECT_DIFF_MIN: 3,
  SPECIAL_CORRECT_DIFF_MAX: 5,
  ULTIMATE_PUNISH_HITS: 8,
  STAKE_OPTIONS: [300, 600, 1000] as const,
};

export function getStreakMultiplier(streak: number): number {
  if (streak >= 5) return 2.5;
  if (streak === 4) return 2.0;
  if (streak === 3) return 1.6;
  if (streak === 2) return 1.3;
  return 1.0;
}

export function calculateQuestionScore(
  isCorrect: boolean,
  remainingMs: number,
  newStreak: number,
): number {
  if (!isCorrect) return 0;
  const clamped = Math.max(0, Math.min(GAME_CONFIG.QUESTION_TIME_MS, remainingMs));
  const base = 100 + Math.round((clamped / GAME_CONFIG.QUESTION_TIME_MS) * 100);
  return Math.round(base * getStreakMultiplier(newStreak));
}

export function calculateSettlementFine(
  winnerScore: number,
  loserScore: number,
  winnerMaxStreak: number,
  options?: {
    winnerCorrectCount?: number;
    loserCorrectCount?: number;
    loserCashBeforeFine?: number;
  },
): SettlementDetail {
  const scoreDiff = Math.max(0, winnerScore - loserScore);
  const streakMultiplier = Number((1 + Math.max(0, winnerMaxStreak - 1) * 0.25).toFixed(2));
  const totalFine = Math.round(scoreDiff * 1.2 * streakMultiplier);

  const hasCorrectCounts =
    typeof options?.winnerCorrectCount === 'number' &&
    typeof options?.loserCorrectCount === 'number';
  const correctDiff = hasCorrectCounts
    ? Math.abs((options?.winnerCorrectCount ?? 0) - (options?.loserCorrectCount ?? 0))
    : undefined;

  const triggeredByCorrectDiff =
    typeof correctDiff === 'number' &&
    correctDiff >= GAME_CONFIG.SPECIAL_CORRECT_DIFF_MIN &&
    correctDiff <= GAME_CONFIG.SPECIAL_CORRECT_DIFF_MAX;

  const willBankruptByFine =
    typeof options?.loserCashBeforeFine === 'number' &&
    scoreDiff > 0 &&
    options.loserCashBeforeFine - totalFine <= 0;

  const triggeredByFiveStreakBankrupt =
    winnerMaxStreak >= GAME_CONFIG.ULTIMATE_DEFEAT_STREAK && willBankruptByFine;

  const isUltimateDefeat = triggeredByCorrectDiff || triggeredByFiveStreakBankrupt;
  const ultimateReason = triggeredByCorrectDiff
    ? 'CORRECT_DIFF'
    : triggeredByFiveStreakBankrupt
      ? 'FIVE_STREAK_BANKRUPT'
      : undefined;

  return {
    scoreDiff,
    winnerMaxStreak,
    streakMultiplier,
    totalFine,
    correctDiff,
    isUltimateDefeat,
    ultimateReason,
  };
}

export interface CharacterDefaultTexts {
  catchphrase: string;
  winTaunt: string;
  lossTaunt: string;
}

export const DEFAULT_PROTAGONIST_TEXTS: Record<string, CharacterDefaultTexts> = {
  protag_1: {
    catchphrase: '操場熱身完畢！身為滿分學霸的我絕對不會輸！',
    winTaunt: '「嘿嘿嘿～慘敗了吧，要被我打屁股囉！下次要多多加油！」',
    lossTaunt: '「啊啊啊⋯⋯怎麼被你打敗到破產了，我的屁股⋯⋯太丟臉了吧⋯⋯」',
  },
  protag_2: {
    catchphrase: '海風與太陽都站在我這邊，準備好接下夏日快答了嗎？',
    winTaunt: '「海風都幫我助攻啦！你的屁股要接受我的教訓喔～」',
    lossTaunt: '「嗚⋯⋯曬著太陽分心答錯直接破產，在海邊挨打好害羞啦⋯⋯」',
  },
  protag_3: {
    catchphrase: '時間壓力下還能冷靜判斷才是致勝關鍵。',
    winTaunt: '「破產結局早就跟你預告了，這幾下打屁股讓你好好認清實力的差距。」',
    lossTaunt: '「啊啊啊不⋯⋯竟然被打敗破產了，輪到我被打屁股懲罰了⋯⋯真不甘心。」',
  },
  protag_4: {
    catchphrase: '今天在頂樓曬過太陽，手感超好！一起來場開心搶答吧！',
    winTaunt: '「耶！大成功！這幾下輕輕拍醒你，下場再一起開心對決吧！」',
    lossTaunt: '「哎呀～直接破產被打屁股了啦！我的小屁股不會再被懲罰，下次一定要雪恥！」',
  },
  protag_5: {
    catchphrase: '起跑姿勢準備就緒，比拚答題速度我可不會讓半步。',
    winTaunt: '「反應慢了半秒就註定輸掉全場，這幾下打屁股幫你調整一下專注力。」',
    lossTaunt: '「居然被擊敗了⋯⋯既然破產就只好接受這幾下打屁股吧。」',
  },
  protag_6: {
    catchphrase: '弓道場練出的專注力，五秒快答絕對正中紅心！',
    winTaunt: '「正中靶心！連對斷掉的話，就乖乖接受這幾記清脆掌擊吧！」',
    lossTaunt: '「唔⋯⋯竟然失手拉偏到破產，弓道社王牌挨打真的好丟臉啊⋯⋯」',
  },
};

export const BOSS_SLUMP_CONFIG = {
  MIN_STAGE_AFTER: 5,
  SLUMP_CHANCE: 0.1,
};

export function createBossSlumpAnswerPlan(
  stageNumber: number,
  totalQuestions: number,
): boolean[] | null {
  if (stageNumber <= BOSS_SLUMP_CONFIG.MIN_STAGE_AFTER || stageNumber >= 11) return null;
  if (Math.random() >= BOSS_SLUMP_CONFIG.SLUMP_CHANCE) return null;
  const targetCorrect = Math.random() < 0.5 ? 2 : 3;
  const clampedTarget = Math.max(0, Math.min(totalQuestions, targetCorrect));
  const indices = Array.from({ length: totalQuestions }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  const correctSet = new Set(indices.slice(0, clampedTarget));
  return Array.from({ length: totalQuestions }, (_, i) => correctSet.has(i));
}

export function rollBossAnswerIndex(
  correctIndex: number,
  accuracy: number,
  forcedCorrect?: boolean | null,
): number {
  if (forcedCorrect === true) {
    return correctIndex;
  }
  const wrongIndices = [0, 1, 2, 3].filter((i) => i !== correctIndex);
  if (forcedCorrect === false) {
    return wrongIndices[Math.floor(Math.random() * wrongIndices.length)];
  }
  const clamped = Math.max(0.05, Math.min(1, accuracy));
  if (Math.random() < clamped) {
    return correctIndex;
  }
  return wrongIndices[Math.floor(Math.random() * wrongIndices.length)];
}

export function rollEffectiveBossAccuracy(
  boss: Pick<BossProfile, 'accuracy' | 'accuracyMin' | 'accuracyMax'>,
  customAccuracy?: number,
): number {
  if (typeof customAccuracy === 'number' && Number.isFinite(customAccuracy)) {
    return Math.max(0.1, Math.min(1, customAccuracy));
  }
  if (
    typeof boss.accuracyMin === 'number' &&
    typeof boss.accuracyMax === 'number' &&
    boss.accuracyMax > boss.accuracyMin
  ) {
    return boss.accuracyMin + Math.random() * (boss.accuracyMax - boss.accuracyMin);
  }
  return boss.accuracy;
}

function pickRandomLine(lines: string[]): string {
  return lines[Math.floor(Math.random() * lines.length)] ?? lines[0];
}

export function generateAuthenticBossTaunt(
  boss: BossProfile,
  outcome: 'WIN' | 'LOSS' | 'TIE',
  bankruptPunished: boolean,
  detail: SettlementDetail | null,
  customTexts?: {
    catchphrase?: string;
    winTaunt?: string;
    lossTaunt?: string;
  },
): string {
  const diff = detail?.scoreDiff ?? 0;
  const streak = detail?.winnerMaxStreak ?? 1;

  if (bankruptPunished && outcome === 'LOSS' && customTexts?.winTaunt?.trim()) {
    return customTexts.winTaunt.trim();
  }
  if (bankruptPunished && outcome === 'WIN' && customTexts?.lossTaunt?.trim()) {
    return customTexts.lossTaunt.trim();
  }

  if (outcome === 'TIE') {
    switch (boss.id) {
      case 'boss_mai':
        return pickRandomLine([
          '「切⋯⋯居然跟我同分！差一點就能親手打你屁股了，下次別想逃！」',
          '「平手算你走運！下節體育課跑完操場再來比一場，我手掌已經熱好囉！」',
        ]);
      case 'boss_student':
        return pickRandomLine([
          '「竟然跟我同分？果然有兩把刷子，下節下課在圖書館再戰一回！」',
          '「模擬考級別的拉鋸戰啊⋯⋯這局平手，回社團後我會多背十頁題庫再來！」',
        ]);
      case 'boss_saori':
        return pickRandomLine([
          '「這場測驗竟然同分呢，文理兼備很不錯喔，下次老師再出進階題考考你。」',
          '「平手收場算你過關一半啦，回去記得多讀兩篇課外讀物再來找老師喔。」',
        ]);
      case 'boss_teacher':
        return pickRandomLine([
          '「這場隨堂測驗算平手，回去記得把錯題和公式再複習一遍喔。」',
          '「能在我的考卷上拿到同分很不錯呢，下次小考老師會再提高難度。」',
        ]);
      case 'boss_mio':
        return pickRandomLine([
          '「聊天室刷起來！這場居然跟實況主打平手，等我調整好鍵盤滑鼠再戰一局！」',
          '「同分加時賽預備！剛才只是熱手暖場，下一局我可不會這麼好講話！」',
        ]);
      case 'boss_anchor':
        return pickRandomLine([
          '「雙方比分緊咬平手，收視率高到導播都不敢切進廣告了！」',
          '「棚內計分板顯示完全平手！這場 SNG 連線對決下週加開延長賽！」',
        ]);
      case 'boss_kotone':
        return pickRandomLine([
          '「真有趣，在私人俱樂部竟有人能跟本小姐打成平手，下局賭注我會再加碼喔。」',
          '「平手只是招待你的前菜而已，下次可要拿出真正配得上頭等席的實力。」',
        ]);
      case 'boss_luna':
        return pickRandomLine([
          '「星盤與塔羅竟然停在完全平衡的位置？這場平手連占星師也感到驚奇呢。」',
          '「命運的鐘擺暫時靜止在中央，下一回合再讓星象揭曉真正的勝負吧。」',
        ]);
      case 'boss_reina':
        return pickRandomLine([
          '「同步率 100.0%——演算結果竟是完全平手，你的思考速度值得系統建立檔案。」',
          '「量子演算法與你的反應幾乎零誤差同步，下次我會解除運算限制再戰。」',
        ]);
      case 'boss_final_random':
        return pickRandomLine([
          '「竟然能在 99% 極限試煉打成平手？下一次隨機召喚可不會這麼輕易收場！」',
          '「與全明星試煉維持完全平手，這份抗壓能力確實配得上最終舞台！」',
        ]);
      default:
        return pickRandomLine([
          '「能跟知識女王打成平手，算你勉強通過殿堂的熱身考驗。」',
          '「同分收場只是序幕，下一次踏上主舞台可沒這般輕鬆。」',
        ]);
    }
  }

  if (boss.id === 'boss_mai') {
    if (outcome === 'LOSS' && bankruptPunished) {
      return pickRandomLine([
        `「終於等到這刻啦！分差輸了 ${diff} 分破產對吧？最喜歡打屁股的我今天一定拍個夠！」`,
        `「連對斷掉輸掉 ${diff} 分就是最好的禮物～乖乖趴好，這幾掌清脆手感我可期待好久了！」`,
      ]);
    }
    if (outcome === 'WIN' && bankruptPunished) {
      return pickRandomLine([
        `「嗚哇⋯⋯明明我是超想打別人屁股的人，怎麼被你 ${streak} 連對打到破產換成我挨打啦！」`,
        `「哨子都吹歪了⋯⋯運動泳裝還沒換好就被 ${streak} 連對逼到歸零，輕一點啦拜託！」`,
      ]);
    }
    if (outcome === 'LOSS') {
      return pickRandomLine([
        `「嘖，只輸 ${diff} 分沒把你打到破產好可惜！下回合我一定要讓你站好挨打！」`,
        '「差一點就能親手教訓你了耶，下次記得連對斷掉乖乖讓我打幾下喔！」',
      ]);
    }
    return pickRandomLine([
      `「可惡，被你 ${streak} 連對逃過手掌心了！等我練好反應速度再把你抓回來打！」`,
      '「算你反應快！下次我一定要親手拍響清脆的掌聲給你看！」',
    ]);
  }

  if (boss.id === 'boss_student') {
    if (outcome === 'LOSS' && bankruptPunished) {
      return pickRandomLine([
        `「連學姊隨手翻的模擬考題都接不住，分差拉開 ${diff} 分！站好挨這五掌，幫你把錯題記進錯題本！」`,
        `「早自習沒背單字對吧？輸了 ${diff} 分還斷連擊，這幾下巴掌就當幫你複習重點！」`,
      ]);
    }
    if (outcome === 'WIN' && bankruptPunished) {
      return pickRandomLine([
        `「嗚⋯⋯我明明背熟整本考古題，怎麼會被你的 ${streak} 連對打到破產⋯⋯社團會笑死我的！」`,
        `「學分還沒修完就先在教室後面挨打⋯⋯你的 ${streak} 連對也太狠了吧，輕一點啦！」`,
      ]);
    }
    if (outcome === 'LOSS') {
      return pickRandomLine([
        '「差一點點就要上講台挨打囉！多寫兩回歷屆試題再來挑戰學姊吧～」',
        `「雖然只差 ${diff} 分沒破產，但學姊的考古題實力可不是開玩笑的喔！」`,
      ]);
    }
    return pickRandomLine([
      `「好強！連對 ${streak} 題把學姊的分數追過去了，下次模擬考見真章！」`,
      '「算你厲害！學姊這就回圖書館加緊K書，下次一定搶回榜首！」',
    ]);
  }

  if (boss.id === 'boss_saori') {
    if (outcome === 'LOSS' && bankruptPunished) {
      return pickRandomLine([
        `「文意理解完全失準，分差落後 ${diff} 分囉。乖乖站好，老師這幾下溫柔的巴掌會讓你把重點記進心裡。」`,
        `「連對斷得太可惜了，輸了 ${diff} 分破產的話，就當作國語課後輔導的貼身懲罰吧。」`,
      ]);
    }
    if (outcome === 'WIN' && bankruptPunished) {
      return pickRandomLine([
        `「哎呀⋯⋯沒想到會被 ${streak} 連對逼到破產，在教職員室下身換成粉紅比基尼挨打真是太羞恥了⋯⋯」`,
        `「國語課本都拿不穩了⋯⋯被打出 ${streak} 連對完敗，這件純粉比基尼的懲罰果然還是太刺激了點⋯⋯」`,
      ]);
    }
    if (outcome === 'LOSS') {
      return pickRandomLine([
        `「這次差 ${diff} 分但還沒到處罰的程度，回去再把成語典故好好複習一遍喔。」`,
        '「表現得很有潛力呢，只要答題更細心一點，很快就能追上老師了。」',
      ]);
    }
    return pickRandomLine([
      `「真是了不起的 ${streak} 連對！看來老師也得回去多準備更深奧的題目了。」`,
      '「能跟上這場節奏真的很棒，老師替你的表現感到開心喔！」',
    ]);
  }

  if (boss.id === 'boss_teacher') {
    if (outcome === 'LOSS' && bankruptPunished) {
      return pickRandomLine([
        `「上課不專心連對一直斷，分差足足差了 ${diff} 分！不用找藉口，直接上講台領取這五下愛的巴掌教育。」`,
        `「實驗數據全盤算錯、總分落後 ${diff} 分，這幾掌幫你把物理公式牢牢記進腦海裡！」`,
      ]);
    }
    if (outcome === 'WIN' && bankruptPunished) {
      return pickRandomLine([
        `「哎呀⋯⋯老師這題公式竟然算錯了，被學生連對 ${streak} 題打到破產，在講台前好丟臉啊⋯⋯」`,
        `「教鞭差點掉地上⋯⋯竟然在自己的理化教室被 ${streak} 連對壓制到挨打，下次一定出更難的考卷！」`,
      ]);
    }
    if (outcome === 'LOSS') {
      return pickRandomLine([
        `「基礎觀念還是不夠熟喔，這次先口頭警告，再落後 ${diff} 分以上老師就不客氣了！」`,
        '「離及格邊緣還差一點火候，回家把講義寫完再來找老師補考。」',
      ]);
    }
    return pickRandomLine([
      '「不愧是我的得意門生！不過下次隨堂測驗我可不會這麼輕易放水喔。」',
      `「能打出 ${streak} 連對代表平常有認真複習，這堂課就算你滿分過關！」`,
    ]);
  }

  if (boss.id === 'boss_mio') {
    if (outcome === 'LOSS' && bankruptPunished) {
      return pickRandomLine([
        `「聊天室整排刷『GG』！分差被拉開 ${diff} 分直接破產，實況主今天親自幫你補課打屁股！」`,
        `「操作直接失誤斷連擊、狂輸 ${diff} 分！這幾記手掌就當給你的實況訂閱懲罰秀囉～」`,
      ]);
    }
    if (outcome === 'WIN' && bankruptPunished) {
      return pickRandomLine([
        `「欸欸欸麥克風還在開啊！居然被觀眾看到我被 ${streak} 連對打到破產挨打，明天剪輯師要笑瘋了啦！」`,
        `「電競女神竟然翻車了⋯⋯被打出 ${streak} 連對直接歸零，手下留情不要把這段剪成精華啊！」`,
      ]);
    }
    if (outcome === 'LOSS') {
      return pickRandomLine([
        `「APM 跟反應都差我一點點喔！才差 ${diff} 分就沒破產，下局我可要全力加速了！」`,
        '「差點就把你的護盾打穿送去懲罰區啦，快回去練練手速再來排一場！」',
      ]);
    }
    return pickRandomLine([
      `「哇這波 ${streak} 連對操作太秀了吧！聊天室都在問你是哪路大神呢！」`,
      '「這場對決節奏超爽快，下次我們直接在決賽直播台再碰頭！」',
    ]);
  }

  if (boss.id === 'boss_anchor') {
    if (outcome === 'LOSS' && bankruptPunished) {
      return pickRandomLine([
        `「歡迎收看破產快報！本台實況轉播你慘輸 ${diff} 分的畫面，黃金時段親自送上這幾記頭條巴掌！」`,
        `「即時新聞插播：挑戰者因連對中斷狂輸 ${diff} 分，主播現場執行掌摑收視保證破 5%！」`,
      ]);
    }
    if (outcome === 'WIN' && bankruptPunished) {
      return pickRandomLine([
        `「導播快切進廣告！我的金牌主播形象怎麼會因為 ${streak} 連對分差在鏡頭前破產挨打啦！」`,
        `「麥克風快關掉！Live 現場居然被打出 ${streak} 連對大逆轉，明天娛樂頭條要怎麼寫啊⋯⋯」`,
      ]);
    }
    if (outcome === 'LOSS') {
      return pickRandomLine([
        '「剛剛差幾百塊就要在攝影棚現場處決了喔！回去看重播檢討一下答題節奏吧。」',
        `「這段 ${diff} 分差的精彩精華，我會剪進晚間新聞的趣味花絮喔！」`,
      ]);
    }
    return pickRandomLine([
      '「臨場反應比我的提詞機還要快！下回棚內特別企劃我們再一決高下。」',
      `「剛才那波 ${streak} 連對簡直是電視台等級的完美表現，導播都忍不住鼓掌了！」`,
    ]);
  }

  if (boss.id === 'boss_kotone') {
    if (outcome === 'LOSS' && bankruptPunished) {
      return pickRandomLine([
        `「敢踏進高級俱樂部還輸掉 ${diff} 分？既然沒錢買單，就由本小姐親手賞你幾記優雅又響亮的教訓吧。」`,
        `「連對斷掉的下場就是負債歸零，輸了 ${diff} 分還想賴帳？站好乖乖領受這幾記懲罰！」`,
      ]);
    }
    if (outcome === 'WIN' && bankruptPunished) {
      return pickRandomLine([
        `「不⋯⋯不可能！本小姐堂堂理事千金，怎麼會在自家俱樂部被你的 ${streak} 連對逼到破產挨打⋯⋯」`,
        `「別碰這件訂製套裝⋯⋯被 ${streak} 連對破產已是奇恥大辱，居然還要接受這種懲罰，太失態了！」`,
      ]);
    }
    if (outcome === 'LOSS') {
      return pickRandomLine([
        `「算你財力還撐得住這 ${diff} 分的罰款，下次可沒這麼便宜放你走出俱樂部喔。」`,
        '「稍微能陪本小姐消遣一下呢，但離征服頂端舞台還差得遠了。」',
      ]);
    }
    return pickRandomLine([
      `「居然能打出 ${streak} 連對讓本小姐甘拜下風，你倒是有資格前往最後的女王殿堂。」`,
      '「眼光與實力都值得肯定，這張俱樂部的黃金通行證就算送給你了。」',
    ]);
  }

  if (boss.id === 'boss_luna') {
    if (outcome === 'LOSS' && bankruptPunished) {
      return pickRandomLine([
        `「星盤早已預言你會在這裡連對中斷！分差落後 ${diff} 分破產，就乖乖讓占卜師親手幫你改運吧～」`,
        `「抽到逆位塔羅還輸了 ${diff} 分對吧？別亂動，這幾記手掌會把你的厄運全部拍散喔！」`,
      ]);
    }
    if (outcome === 'WIN' && bankruptPunished) {
      return pickRandomLine([
        `「嗚哇⋯⋯占星水晶都裂開了！今天星象逆行加上你的 ${streak} 連對，換成我在占卜殿堂挨打好丟臉啊⋯⋯」`,
        `「明明占卜說今天勝率超過九成的⋯⋯怎麼被你 ${streak} 連對打到破產了啦，輕一點喔！」`,
      ]);
    }
    if (outcome === 'LOSS') {
      return pickRandomLine([
        `「剛才占卜手感還在暖機呢，才輸 ${diff} 分算你躲過一劫，下回合星象轉正我可不會放水！」`,
        '「差一點就能觸發塔羅的懲罰儀式了呢，下次記得別再讓我看穿你的猶豫囉～」',
      ]);
    }
    return pickRandomLine([
      `「星盤浮動偏低果然影響到判斷了⋯⋯居然被你打出 ${streak} 連對逆轉，算你運氣與實力兼具！」`,
      '「今天星象站在你那邊呢，下次滿月占卜時我們再重新較量！」',
    ]);
  }

  if (boss.id === 'boss_reina') {
    if (outcome === 'LOSS' && bankruptPunished) {
      return pickRandomLine([
        `「算力鎖定 100%，你的失誤完全在演算模型之內！落後 ${diff} 分破產，現場執行系統懲罰程序。」`,
        `「對抗量子演算卻中斷連擊輸了 ${diff} 分，這幾下清脆的掌擊就是最直覺的系統校準。」`,
      ]);
    }
    if (outcome === 'WIN' && bankruptPunished) {
      return pickRandomLine([
        `「警告、核心過熱⋯⋯居然在訊號浮動期被你的 ${streak} 連對突破防線破產，這種實驗室懲罰記錄千萬別外流⋯⋯」`,
        `「運算誤差竟擴大到直接歸零⋯⋯被 ${streak} 連對打敗還要接受實戰懲罰，太失策了⋯⋯」`,
      ]);
    }
    if (outcome === 'LOSS') {
      return pickRandomLine([
        `「還差一點就把你的資金槽徹底清零了呢，僅差 ${diff} 分算你勉強通過壓力測試。」`,
        '「當訊號恢復滿載時，你的連擊節奏將無所遁形，準備好下一輪測試吧。」',
      ]);
    }
    return pickRandomLine([
      `「竟能趁著運算頻率浮動打出 ${streak} 連對超車⋯⋯我會重新修正這套量子模型的。」`,
      '「不錯的臨場決策能力，但真正的極限試煉才在下一扇門後等著你。」',
    ]);
  }

  if (boss.id === 'boss_final_random') {
    if (outcome === 'LOSS' && bankruptPunished) {
      return pickRandomLine([
        `「99% 準確率的終極王座可不是靠運氣就能跨越的！落後 ${diff} 分破產，乖乖收下這場最終懲罰吧！」`,
        `「不論隨機召喚出誰，99% 的壓迫感都是絕對的！輸掉 ${diff} 分就老實領受這幾記掌聲吧！」`,
      ]);
    }
    if (outcome === 'WIN' && bankruptPunished) {
      return pickRandomLine([
        `「難以置信⋯⋯竟然能以 ${streak} 連對正面擊潰 99% 準確率的最終王座！這場勝利與懲罰我心服口服！」`,
        `「99% 的極限演算居然被你的 ${streak} 連對完全壓制⋯⋯太強了，輕一點拍打吧！」`,
      ]);
    }
    if (outcome === 'LOSS') {
      return pickRandomLine([
        `「能在 99% 試煉撐住沒直接破產已經很了不起了，下一次再挑戰這 ${diff} 分的門檻吧。」`,
        '「終極王座的大門就在眼前，調整呼吸後再重新迎戰隨機對手吧。」',
      ]);
    }
    return pickRandomLine([
      `「在 99% 極限試煉打出 ${streak} 連對勝出，你已經是名副其實的超級智慧王！」`,
      '「連最終王座也無法阻擋你的鋒芒，下次再看看會隨機抽到哪位對手迎戰吧！」',
    ]);
  }

  // boss_queen (知識女王)
  if (outcome === 'LOSS' && bankruptPunished) {
    return pickRandomLine([
      `「在女王的知識殿堂主場竟敢斷連擊？${diff} 分的差距就是絕對壓制，乖乖在舞台上領受這幾記掌聲吧！」`,
      `「敢押大注登上王座挑戰卻落後 ${diff} 分，這幾掌就是王座為你寫下的敗北印記。」`,
    ]);
  }
  if (outcome === 'WIN' && bankruptPunished) {
    return pickRandomLine([
      `「可惡⋯⋯殿堂主場的氣勢居然被你的 ${streak} 連對給破防了！別以為贏一次就能動搖女王的王座！」`,
      `「連我也會算錯連擊倍率嗎⋯⋯被打出 ${streak} 連對而破產受罰，這筆帳女王記住了！」`,
    ]);
  }
  if (outcome === 'LOSS') {
    return pickRandomLine([
      '「算你運氣好保住一點資金，下次在決賽舞台可沒這麼容易逃過處刑！」',
      `「能撐過 ${diff} 分差距還沒歸零算你頑強，但王座依然遙不可及。」`,
    ]);
  }
  return pickRandomLine([
    '「能跟女王打到這個分數確實厲害，但真正的知識殿堂還沒這麼快認輸。」',
    `「${streak} 連對的氣勢確實驚人，下次女王會用雙倍速度奪回主導權。」`,
  ]);
}

export function generateProtagonistOpponentTaunt(
  protagonistId: string,
  playerOutcome: 'WIN' | 'LOSS' | 'TIE',
  bankruptPunished: boolean,
  customTexts?: {
    catchphrase?: string;
    winTaunt?: string;
    lossTaunt?: string;
  },
): string {
  // Flip perspective: when player LOST, opponent protagonist WON!
  const oppOutcome: 'WIN' | 'LOSS' | 'TIE' =
    playerOutcome === 'WIN' ? 'LOSS' : playerOutcome === 'LOSS' ? 'WIN' : 'TIE';
  return generateMultiplayerTaunt(protagonistId, oppOutcome, bankruptPunished, customTexts);
}

export function generateMultiplayerTaunt(
  protagonistId: string,
  outcome: 'WIN' | 'LOSS' | 'TIE',
  bankruptPunished: boolean,
  customTexts?: {
    catchphrase?: string;
    winTaunt?: string;
    lossTaunt?: string;
  },
): string {
  if (outcome === 'TIE') {
    return '「兩人節奏幾乎完全同步！這場同分對決下回一定要分出高下！」';
  }
  if (bankruptPunished && outcome === 'WIN' && customTexts?.winTaunt?.trim()) {
    return customTexts.winTaunt.trim();
  }
  if (bankruptPunished && outcome === 'LOSS' && customTexts?.lossTaunt?.trim()) {
    return customTexts.lossTaunt.trim();
  }
  switch (protagonistId) {
    case 'protag_2':
      if (outcome === 'WIN') {
        return bankruptPunished
          ? '「海風都幫我助攻啦！沙灘上這幾掌可是充滿夏日熱情的教訓喔～」'
          : '「海邊衝浪節奏就是比你快一拍，下次記得擦防曬再來迎戰！」';
      }
      return bankruptPunished
        ? '「嗚⋯⋯曬著太陽分心答錯直接破產，在海邊挨打好害羞啦⋯⋯」'
        : '「差點就在海灘上被抓去打屁股了，下次一定用連對扳回一城！」';
    case 'protag_3':
      if (outcome === 'WIN') {
        return bankruptPunished
          ? '「機率早就算好了，這幾掌只是讓連對斷掉的你認清實力的差距。」'
          : '「題目解答毫無懸念，冷靜判斷才是致勝的唯一法則。」';
      }
      return bankruptPunished
        ? '「失策⋯⋯竟然在這麼基礎的題組失誤破產，這種懲罰真令人不甘心。」'
        : '「這一局算我大意，下回合不會再讓你有超前分差的機會。」';
    case 'protag_4':
      if (outcome === 'WIN') {
        return bankruptPunished
          ? '「耶！連對大成功！這幾下輕輕拍醒你，下場再一起開心對決吧！」'
          : '「今天手感超棒的，下次再來頂樓比一場更刺激的！」';
      }
      return bankruptPunished
        ? '「哇啊直接破產被打屁股了啦！雖然好痛，但認輸領完重振資金再來雪恥！」'
        : '「哎呀差一點就追上了，下局我一定要把連對維持到底！」';
    case 'protag_5':
      if (outcome === 'WIN') {
        return bankruptPunished
          ? '「起跑反應慢了半秒就註定輸掉全場，這幾掌幫你調整一下專注力。」'
          : '「速度與準確率都在我的配速之中，期待你下一次的挑戰。」';
      }
      return bankruptPunished
        ? '「配速完全被打亂了⋯⋯既然破產就乾脆地接受這幾掌吧。」'
        : '「這次節奏被你搶先一步，下一局跑道上見真章。」';
    case 'protag_6':
      if (outcome === 'WIN') {
        return bankruptPunished
          ? '「五秒專注力正中紅心！這幾記手掌就當幫你校正瞄準節奏吧！」'
          : '「心無雜念才能百發百中，下回合歡迎再來切磋！」';
      }
      return bankruptPunished
        ? '「竟然連對斷線破產了⋯⋯在弓道場外面挨打真的太害羞啦⋯⋯」'
        : '「這次瞄準稍微偏了一點，下一局絕對正中靶心逆轉！」';
    default:
      if (outcome === 'WIN') {
        return bankruptPunished
          ? '「運動場訓練出的反應速度可不是蓋的！這幾掌收下吧！」'
          : '「連對加分超爽快！下次再來挑戰我的五連擊紀錄！」';
      }
      return bankruptPunished
        ? '「嗚哇⋯⋯分差被拉這麼大直接破產，手下留情不要拍太用力啊！」'
        : '「差點就要挨打了，趕快熱身一下準備下一場復仇戰！」';
  }
}

export function getRolePunishPresets(
  opponentId?: string,
  isOpponentPunisher: boolean = false,
): string[] {
  if (isOpponentPunisher) {
    switch (opponentId) {
      case 'boss_mai':
        return [
          '「啪！超喜歡這種清脆的手感～叫你連對斷掉，乖乖讓我拍個過癮！」',
          '「還敢轉頭看嗎？這記重掌是體育股長最愛的節奏教訓喔！」',
          '「哨聲響起，再補一記紮實掌擊，下次答題可別再慢半拍啦！」',
          '「手心熱呼呼的正好順手，再收下這最後一掌吧！」',
        ];
      case 'boss_student':
        return [
          '「這幾掌幫你把漏背的模擬考重點拍進腦袋！」',
          '「在圖書館答輸學姊，當然要乖乖領受錯題懲罰！」',
          '「下課鐘還沒響呢，這記手掌先幫你補滿錯題學分！」',
          '「連對斷掉的代價就是這幾下，下次考試記得再多複習！」',
        ];
      case 'boss_saori':
        return [
          '「老師出手會拿捏力道，但這幾掌一定要讓你牢牢記住喔。」',
          '「上課要專心聽講，這記巴掌當作國語文法的課後提醒。」',
          '「連對沒接好太可惜了，站好接受老師的溫柔處罰吧。」',
          '「最後這掌收尾，回去要好好複習再來找老師挑戰喔。」',
        ];
      case 'boss_teacher':
        return [
          '「實驗計算出錯可是很嚴重的，上講台領受這記愛的巴掌！」',
          '「物理公式又背錯了對吧？這掌幫你清醒一下腦袋！」',
          '「隨堂測驗破產不及格，教鞭先收起來，老師親自動手！」',
          '「最後一記響亮教育掌，下次不准再隨便中斷連對了！」',
        ];
      case 'boss_mio':
        return [
          '「聊天室刷起來！實況主親手送上清脆爆擊打屁股！」',
          '「這記連擊巴掌直接剪進本週精華，鏡頭特寫拍清楚囉！」',
          '「破產的挑戰者乖乖挨打，彈幕都在幫這掌聲倒數呢！」',
          '「GG 收工！這最後一掌送給今天勇氣可嘉的觀眾朋友！」',
        ];
      case 'boss_anchor':
        return [
          '「SNG 現場連線實況！這記黃金時段頭條巴掌收視保證破表！」',
          '「導播鏡頭拉近！全國觀眾正在見證這記清脆響亮的教訓！」',
          '「提詞機也寫著破產必罰，主播親手補上一記現場處決！」',
          '「新聞播報最後補上一掌，明晚同一時間歡迎再來雪恥！」',
        ];
      case 'boss_kotone':
        return [
          '「既然付不出違約金，就乖乖領受本小姐這記優雅卻毫不留情的掌擊！」',
          '「在高級俱樂部輸到歸零可真難看，這掌替你長點記性。」',
          '「手掌落下清脆得剛剛好，連空氣都彌漫著勝者的從容呢。」',
          '「最後這記落款收尾，想挑戰高門檻就回去練好本事再來。」',
        ];
      case 'boss_luna':
        return [
          '「塔羅牌指示今天最適合幫破產挑戰者拍打改運囉～啪！」',
          '「星象顯示你的屁股正需要這幾記清脆掌擊來消除厄運呢！」',
          '「別躲了喔，占星師的手掌可是準確度百分百的！」',
          '「最後一掌幫你把連對運氣拍回來，下次再來抽牌對決吧！」',
        ];
      case 'boss_reina':
        return [
          '「系統計算出最佳擊打角度與力道，執行清脆掌擊！」',
          '「量子模擬顯示這幾下能有效提升你下場的反應神經速度。」',
          '「破產誤差歸零完成，請安靜接受剩餘次數的校準拍打。」',
          '「最終懲罰程序執行完畢，已記錄本場對決數據。」',
        ];
      case 'boss_final_random':
        return [
          '「面對 99% 終極試煉仍敢中斷連對？這幾掌就是最終王座的洗禮！」',
          '「在全明星隨機殿堂落敗破產，全場都在見證這記震撼掌聲！」',
          '「極限試煉毫不手軟，再收下這記清脆響亮的終極教訓！」',
          '「最終掌印落下，記住這份差一點就能觸及王座的滋味吧！」',
        ];
      default:
        return [
          '「在知識女王的主場落敗，乖乖領受這記威嚴十足的殿堂掌擊！」',
          '「分差拉開的絕望就用這幾下巴掌印記在腦海裡吧！」',
          '「王座之下無人能僥倖逃罰，再收下這記清脆懲處！」',
          '「最後一掌完美定音，等你有足夠底氣再來仰望這座舞台！」',
        ];
    }
  }

  switch (opponentId) {
    case 'boss_mai':
      return [
        '「不是最喜歡打別人屁股嗎？今天換妳乖乖站好領受這記手掌！」',
        '「體育股長哨子掉地上了吧？這掌幫妳把節奏感拍回來！」',
        '「穿著短裙或泳裝也逃不掉連對逆轉，再收下一記！」',
        '「清脆響亮的逆轉掌聲，以後還敢隨便小看挑戰者嗎？」',
      ];
    case 'boss_student':
      return [
        '「這幾掌幫學姊把漏背的模擬考重點拍進腦袋！」',
        '「圖書館學霸也有滑鐵盧的時候，乖乖接受錯題懲罰吧！」',
        '「下課鐘還沒響呢，這記手掌先幫妳補上學分！」',
        '「連對被逆轉了吧？下次考試前記得再多複習兩遍！」',
      ];
    case 'boss_saori':
      return [
        '「國語老師今天也看錯題意了吧？換學生上講台發放貼身掌罰！」',
        '「破產的代價可不輕喔，這記清脆巴掌幫老師醒醒神！」',
        '「連對五題壓制全場，請老師乖乖配合這堂特別輔導課！」',
        '「溫柔的老師臉紅求饒了呢，再收下這最後一記響亮懲罰！」',
      ];
    case 'boss_teacher':
      return [
        '「老師今天自己算錯公式，換學生來上講台發放愛的巴掌！」',
        '「實驗數據大翻車！這幾掌幫老師把化學式重新校正！」',
        '「隨堂測驗不及格的代價，老師也要親自示範挨打喔！」',
        '「粉筆灰先放一邊，乖乖領受這堂課的實作懲罰吧！」',
      ];
    case 'boss_mio':
      return [
        '「電競女神實況翻車現場！聊天室全體見證這記清脆巴掌！」',
        '「手速再快也擋不住五秒連對逆轉，這掌直接衝上發燒影片！」',
        '「麥克風收音超清楚對吧？再補上一記讓彈幕狂刷 666！」',
        '「今天就讓挑戰者接管直播台，幫實況主送上這份震撼教育！」',
      ];
    case 'boss_anchor':
      return [
        '「即時頭條快報：金牌主播收視率破產，現場實況挨打中！」',
        '「導播千萬別切廣告，全國觀眾都在見證這記清脆巴掌！」',
        '「提詞機也救不了這波分差，主播台直接變成懲罰現場！」',
        '「這段高畫質拍打實況，明晚黃金時段記得重播喔！」',
      ];
    case 'boss_kotone':
      return [
        '「再高級的俱樂部也護不住破產的資產，千金小姐請乖乖挨打！」',
        '「連對分數把金卡徹底榨乾啦，這掌讓妳記住挑戰者的實力！」',
        '「高跟靴先站穩囉，接下來這記清脆掌擊可不會手下留情！」',
        '「最後一掌完美收工，多謝千金小姐大方送上的豐富獎金！」',
      ];
    case 'boss_queen':
      return [
        '「連對五題直接攻破殿堂！請女王暫時離開王座領罰吧！」',
        '「星光主舞台今天換人作主，這幾掌幫妳記得挑戰者的名字！」',
        '「再高的底金也擋不住連擊分差，乖乖收下這份逆轉教訓！」',
        '「泳池主場配這記響亮掌印，今天這局勝利屬於我！」',
      ];
    case 'boss_luna':
      return [
        '「星象算錯了吧？換挑戰者來幫占卜師拍打改運囉！」',
        '「塔羅逆位大破產！這記清脆巴掌比水晶球還靈驗呢！」',
        '「紫髮飄起來囉，乖乖在占星舞台領受這堂改運懲罰！」',
        '「最後一掌替妳重置星盤運勢，下次占卜前記得先算算我的連對！」',
      ];
    case 'boss_reina':
      return [
        '「量子系統過載翻車啦！就由我來幫總裁物理降溫重開機！」',
        '「訊號浮動期被五秒連對抓到破綻了吧？這記巴掌精準命中！」',
        '「冷靜的情報總裁臉紅求饒了呢，再補上一記系統校準掌！」',
        '「實驗室全螢幕都在轉播這段懲罰實況，最後一掌完美收工！」',
      ];
    case 'boss_final_random':
      return [
        '「就算是 99% 準確率的隨機王座，一樣照樣拿下破產拍打！」',
        '「正面突破最終試煉！這幾記巴掌寫滿了新科智慧王的榮耀！」',
        '「無論抽出哪位最強對手，今天站到最後的贏家都是我！」',
        '「最後一掌響徹全場！正式登頂超級智慧王最高殿堂！」',
      ];
    default:
      return [
        '手掌高高舉起，「啪！」一聲清脆打在屁股上！',
        '使出一記紮實的掌擊，打得對方臉紅求饒！',
        '掌風俐落揮下，提醒對方下次記得維持連對！',
        '連續拍打節奏不停，全場都在見證這場教訓！',
      ];
  }
}

export const BOSS_PROFILES: BossProfile[] = [
  {
    id: 'boss_mai',
    stageNumber: 1,
    unlockRequirementBossId: null,
    name: '葉月舞',
    title: '風紀體育股長',
    city: '校園社團走廊',
    entryFee: 200,
    startingCash: 500,
    accuracy: 0.65,
    minReactionMs: 2100,
    maxReactionMs: 4200,
    catchphrase: '我最喜歡看挑戰者答錯破產，乖乖站好被我打屁股了！準備好讓屁股接受我的懲罰了嗎？',
    punishLine: '「嘿嘿，超喜歡你屁股的手感！誰叫你失敗破產了呢，再多拍幾下好好記住恥辱吧！」',
    bankruptLine: '「嗚啊⋯⋯我的屁股⋯⋯明明是我最想打別人屁股的，怎麼變成我破產了啦⋯⋯」',
  },
  {
    id: 'boss_student',
    stageNumber: 2,
    unlockRequirementBossId: 'boss_mai',
    name: '蘇晴嵐',
    title: '資優學霸',
    city: '校園圖書館',
    entryFee: 300,
    startingCash: 750,
    accuracy: 0.7,
    minReactionMs: 1900,
    maxReactionMs: 3900,
    catchphrase: '題庫我昨晚剛背完一遍，我會連對所以不要掉以輕心喔！',
    punishLine: '「不好意思～你破產囉！讓我來打你的小屁股幫你提神醒腦！」',
    bankruptLine: '「嗚哇⋯⋯我明明背熟題庫，怎麼還破產了，太丟臉了，我的小屁股啊！」',
  },
  {
    id: 'boss_saori',
    stageNumber: 3,
    unlockRequirementBossId: 'boss_student',
    name: '橘紗織',
    title: '溫柔國語教師',
    city: '學院教職員室',
    entryFee: 450,
    startingCash: 1000,
    accuracy: 0.75,
    minReactionMs: 1700,
    maxReactionMs: 3600,
    catchphrase: '答題就像寫文章一樣講究連貫，一旦答錯可是要接受老師特別輔導的喔。',
    punishLine: '「嘿嘿～老師我已經打過很多學生的屁股了，你不是唯一失敗的，乖乖站好讓小屁股接受這幾下愛的提醒吧。」',
    bankruptLine: '「哎呀⋯⋯不小心被打敗啦，老師也要被打屁股，太害羞了⋯⋯請你手下留情。」',
  },
  {
    id: 'boss_teacher',
    stageNumber: 4,
    unlockRequirementBossId: 'boss_saori',
    name: '顧若琳',
    title: '日系理化老師',
    city: '明星高中教室',
    entryFee: 600,
    startingCash: 1400,
    accuracy: 0.8,
    minReactionMs: 1500,
    maxReactionMs: 3300,
    catchphrase: '答題要穩定連對，分數落後太多可是要上講台被我小懲罰的喔。',
    punishLine: '「我教過的都忘了嗎⋯⋯我要打你的屁股！破產大敗的話老師的懲罰可不輕喔，乖乖站好接受愛的教育！」',
    bankruptLine: '「哎呀⋯⋯沒想到竟然輸給學生這麼多分，真是失態了，我的屁股啊啊啊啊。」',
  },
  {
    id: 'boss_mio',
    stageNumber: 5,
    unlockRequirementBossId: 'boss_teacher',
    name: '神崎澪',
    title: '電競實況女神',
    city: '電競直播攝影棚',
    entryFee: 1000,
    startingCash: 2200,
    accuracy: 0.85,
    minReactionMs: 1300,
    maxReactionMs: 2900,
    catchphrase: '直播間三萬觀眾都在看，你等下準備公開受罰吧！可是很丟臉的喔。',
    punishLine: '「哈哈哈～就說過會被我打敗吧。準備在大家面前被我打屁股吧～這下可是大恥辱喔！」',
    bankruptLine: '「麥克風跟畫面快關掉！我怎麼會破產啦！唉呦⋯⋯我的屁股⋯⋯太丟臉了啦！」',
  },
  {
    id: 'boss_anchor',
    stageNumber: 6,
    unlockRequirementBossId: 'boss_mio',
    name: '溫雪菲',
    title: '金牌主播',
    city: '電視台攝影棚',
    entryFee: 1500,
    startingCash: 3200,
    accuracy: 0.9,
    minReactionMs: 1100,
    maxReactionMs: 2600,
    catchphrase: '全國觀眾都在看，準備好破產受罰吧！你的屁股可是要被全國轉播的喔！',
    punishLine: '「哈哈～收視率爆表！全國都看著你被打屁股，是不是超級羞恥啊？」',
    bankruptLine: '「導播快切畫面⋯⋯啊！我怎麼會在直播上破產，我的屁股⋯⋯不要再看了，太羞恥了！」',
  },
  {
    id: 'boss_kotone',
    stageNumber: 7,
    unlockRequirementBossId: 'boss_anchor',
    name: '白鳥琴音',
    title: '名門千金理事',
    city: '空中私人俱樂部',
    entryFee: 2400,
    startingCash: 4800,
    accuracy: 0.95,
    minReactionMs: 900,
    maxReactionMs: 2300,
    catchphrase: '敢花重金來找我挑戰？輸了可是要留下教訓的喔。',
    punishLine: '「破產的下場，就是由本小姐親手給你教訓吧，你的屁股要留下一輩子的恥辱了。」',
    bankruptLine: '「本小姐的私人資金竟然被榨乾了，屁股也失守了⋯⋯我會記住這次屁股的恥辱的！」',
  },
  {
    id: 'boss_queen',
    stageNumber: 8,
    unlockRequirementBossId: 'boss_kotone',
    name: '伊莉絲',
    title: '知識女王',
    city: '星光榮耀主舞台',
    entryFee: 3500,
    startingCash: 6800,
    accuracy: 0.98,
    minReactionMs: 750,
    maxReactionMs: 2000,
    catchphrase: '敢來挑戰知識女王主場？只要斷一次連擊就準備歸零吧。',
    punishLine: '「輸給女王就別想保留顏面，親手給你最難忘的教訓！」',
    bankruptLine: '「不可能⋯⋯我竟然被打屁股了！」',
  },
  {
    id: 'boss_luna',
    stageNumber: 9,
    unlockRequirementBossId: 'boss_queen',
    name: '月城露娜',
    title: '星象占卜師',
    city: '神秘占星殿堂',
    entryFee: 4200,
    startingCash: 8200,
    accuracy: 0.86,
    accuracyMin: 0.72,
    accuracyMax: 0.99,
    minReactionMs: 700,
    maxReactionMs: 1950,
    catchphrase: '答對率隨星象運勢在 72%～99% 之間浮動，敢賭一把你今天的塔羅運氣嗎？',
    punishLine: '「嘻嘻～星盤早就算到你會破產囉！乖乖站好讓占卜師親手幫你拍打改運吧！」',
    bankruptLine: '「嗚⋯⋯水晶球失靈了啦，怎麼在星象浮動時破產換成我被打屁股啊⋯⋯」',
  },
  {
    id: 'boss_reina',
    stageNumber: 10,
    unlockRequirementBossId: 'boss_luna',
    name: '九條玲奈',
    title: '量子駭客總裁',
    city: '霓虹中控實驗室',
    entryFee: 5000,
    startingCash: 10000,
    accuracy: 0.90,
    accuracyMin: 0.78,
    accuracyMax: 1.0,
    minReactionMs: 650,
    maxReactionMs: 1850,
    catchphrase: '我的量子演算準確率會在 78%～100% 之間即時波動，一旦訊號滿載你將毫無勝算！',
    punishLine: '「哼哼，運算頻率正好衝上 100%！破產的代價就是老實領受這幾記掌擊校準！」',
    bankruptLine: '「警告、防護系統過熱⋯⋯居然在波動期被打到破產受罰，這段畫面不准存檔⋯⋯」',
  },
  {
    id: 'boss_final_random',
    stageNumber: 11,
    unlockRequirementBossId: 'boss_reina',
    name: '終極隨機王座',
    title: '全明星鏡像試煉',
    city: '無盡星輝終點站',
    entryFee: 6000,
    startingCash: 12000,
    accuracy: 0.99,
    isRandomMirrorStage: true,
    minReactionMs: 600,
    maxReactionMs: 1700,
    catchphrase: '最終試煉將隨機抽選全體關主或全體主角之一迎戰，且擁有高達 99% 的極限答對率！',
    punishLine: '「嘻嘻～連最終 99% 試煉都敢硬闖卻破產了，乖乖在全明星面前接受打屁股吧！」',
    bankruptLine: '「竟然能正面突破 99% 準確率的最終王座⋯⋯這場終極懲罰我甘拜下風！」',
  },
];

export function getDefaultCharacterTexts(characterId: string): CharacterDefaultTexts {
  const boss = BOSS_PROFILES.find((b) => b.id === characterId);
  if (boss) {
    return {
      catchphrase: boss.catchphrase,
      winTaunt: boss.punishLine,
      lossTaunt: boss.bankruptLine,
    };
  }
  return (
    DEFAULT_PROTAGONIST_TEXTS[characterId] ?? {
      catchphrase: '五秒快答隨時迎戰！',
      winTaunt: '「連對得分成功，這幾掌收下吧！」',
      lossTaunt: '「一時大意被追過分差了，下次一定討回來！」',
    }
  );
}

const RAW_TRIVIA_BANK: TriviaQuestion[] = [
  // === 動漫電玩 (n01 - n10) ===
  {
    id: 'n01',
    category: '動漫電玩',
    question: '在人氣動畫《葬送的芙莉蓮》中，精靈魔法使芙莉蓮每次看到哪一種東西幾乎都會忍不住被騙進去？',
    options: ['神秘魔法藥水', '寶箱怪（偽裝成寶箱）', '會說話的魔導書', '古代傳送陣'],
    correctIndex: 1,
    explanation: '即使知道有 99% 機率是寶箱怪，芙莉蓮仍抱持「萬一裡面有稀有魔導書」的期待而被咬住。',
  },
  {
    id: 'n02',
    category: '動漫電玩',
    question: '任天堂《斯普拉遁》（Splatoon）系列對戰勝負的主要判定依據是什麼？',
    options: ['擊倒對手的總次數', '墨水塗滿地面的面積比例', '撿取金幣的數量', '到達終點的時間'],
    correctIndex: 1,
    explanation: '《斯普拉遁》經典的占地對戰模式以比賽結束時雙方墨水塗地覆蓋率高低決定勝負。',
  },
  {
    id: 'n03',
    category: '動漫電玩',
    question: '排球漫畫《排球少年！！》中，烏野高中主將澤村大地最擅長且全隊賴以為生的球技特質是什麼？',
    options: ['超高打點直線扣殺', '銅牆鐵壁般的接球防守', '左撇子魔球發球', '雙人快攻指揮'],
    correctIndex: 1,
    explanation: '烏野最穩固的地基就是隊長大地冷靜精準的接球與防守涵蓋力。',
  },
  {
    id: 'n04',
    category: '動漫電玩',
    question: '《航海王》草帽海賊團的廚師香吉士，為了保護雙手不拿來戰鬥，堅持只用哪個部位攻擊敵人？',
    options: ['鐵頭功', '雙腳踢擊', '雙肘撞擊', '特製菜刀'],
    correctIndex: 1,
    explanation: '香吉士認為廚師的手是用來做料理的，因此戰鬥時一律使用腳技。',
  },
  {
    id: 'n05',
    category: '動漫電玩',
    question: '《寶可夢》系列中，水系、火系與草系三大初始屬性之間存在什麼樣的相剋關係？',
    options: ['火剋水、水剋草、草剋火', '水剋火、火剋草、草剋水', '三者互不相剋', '草與火互剋、水獨立'],
    correctIndex: 1,
    explanation: '經典御三家循環為：水剋火、火剋草、草剋水。',
  },
  {
    id: 'n06',
    category: '動漫電玩',
    question: '《進擊的巨人》調查兵團在立體機動裝置戰鬥中，用來快速切斷巨人後頸弱點的武器是什麼？',
    options: ['銀製長矛', '可替換式超硬質刀片', '雷射光劍', '黑曜石短匕'],
    correctIndex: 1,
    explanation: '調查兵團刀柄可快速更換盒裝的超硬質鋼刀片，專攻巨人後頸弱點。',
  },
  {
    id: 'n07',
    category: '動漫電玩',
    question: '電玩遊戲界常提到的「RPG」是哪三個英文字母的縮寫？',
    options: ['Real Play Graphics', 'Role-Playing Game', 'Rapid Point Generator', 'Remote Player Grid'],
    correctIndex: 1,
    explanation: 'RPG 即 Role-Playing Game（角色扮演遊戲）。',
  },
  {
    id: 'n08',
    category: '動漫電玩',
    question: '在《集合啦！動物森友會》中，專門把無人島開發計畫推銷給玩家並持續收房貸的狸貓叫什麼名字？',
    options: ['西施惠', '豆狸', '狸克', '傅達'],
    correctIndex: 2,
    explanation: '狸克（Tom Nook）是動森系列經典的地產大亨狸貓社長。',
  },
  {
    id: 'n09',
    category: '動漫電玩',
    question: '漫畫《名偵探柯南》中，高中生工藤新一縮小後化名「江戶川柯南」，名字靈感來自兩位推理作家，分別是誰？',
    options: ['阿嘉莎克莉絲蒂與東野圭吾', '江戶川亂步與柯南道爾', '橫溝正史與莫里斯盧布朗', '松本清張與艾勒里昆恩'],
    correctIndex: 1,
    explanation: '「江戶川」取自日本推理之父江戶川亂步，「柯南」取自《福爾摩斯》作者亞瑟・柯南・道爾。',
  },
  {
    id: 'n10',
    category: '動漫電玩',
    question: '經典紅白機遊戲《俄羅斯方塊》最初是由哪一個國家的程式設計師創造出來的？',
    options: ['日本', '美國', '蘇聯（俄羅斯）', '德國'],
    correctIndex: 2,
    explanation: '《俄羅斯方塊》（Tetris）由蘇聯科學院工程師阿列克謝・帕基特諾夫於 1984 年開發。',
  },

  // === 宇宙天文 (n11 - n20) ===
  {
    id: 'n11',
    category: '宇宙天文',
    question: '太陽系八大行星之中，目前已知擁有「最高山峰（奧林帕斯山）」的行星是哪一顆？',
    options: ['地球', '金星', '火星', '水星'],
    correctIndex: 2,
    explanation: '火星上的奧林帕斯盾狀火山高度約 21.9 公里，接近聖母峰的兩倍半。',
  },
  {
    id: 'n12',
    category: '宇宙天文',
    question: '天文學常用單位「光年」（Light-year）是用來測量哪一種物理量？',
    options: ['時間長度', '星體亮度', '距離長度', '恆星年齡'],
    correctIndex: 2,
    explanation: '光年是指光在真空中一年內行進的距離，約為 9.46 兆公里。',
  },
  {
    id: 'n13',
    category: '宇宙天文',
    question: '為什麼我們在地球上永遠只能看到月球的同一面，而看不到「月球背面」？',
    options: ['月球完全不會自轉', '月球自轉與公轉週期相同（潮汐鎖定）', '地球大氣層折射效果', '月球背面完全沒有光照'],
    correctIndex: 1,
    explanation: '月球因潮汐鎖定，自轉一圈與繞地球公轉一圈同為約 27.3 天，故永遠以同一面朝向地球。',
  },
  {
    id: 'n14',
    category: '宇宙天文',
    question: '地球上出現壯麗的「極光」現象，主要是太陽風帶電粒子撞擊地球哪裡所產生的？',
    options: ['海平面水氣', '高空磁層與大氣氣體分子', '臭氧層破洞', '對流層積雨雲'],
    correctIndex: 1,
    explanation: '太陽風高能粒子沿地球磁力線進入南北極高空，激發氧與氮分子發出綠、紅或紫色極光。',
  },
  {
    id: 'n15',
    category: '宇宙天文',
    question: '太陽系中表面溫度最高（約攝氏 460°C 以上，比水星還熱）的行星是哪一顆？',
    options: ['水星', '金星', '火星', '木星'],
    correctIndex: 1,
    explanation: '金星擁有極濃厚的二氧化碳大氣層產生強烈溫室效應，使地表溫度高居八大行星之冠。',
  },
  {
    id: 'n16',
    category: '宇宙天文',
    question: '著名週期彗星「哈雷彗星」大約每隔多少年會回歸靠近地球一次？',
    options: ['約 12 年', '約 35 年', '約 75–76 年', '約 150 年'],
    correctIndex: 2,
    explanation: '哈雷彗星公轉週期約 75 至 76 年，下一次回歸預計落在 2061 年。',
  },
  {
    id: 'n17',
    category: '宇宙天文',
    question: '在太陽系八大行星裡，哪一顆行星的平均密度竟然比水還小，理論上放進巨型浴缸會浮起來？',
    options: ['木星', '土星', '天王星', '海王星'],
    correctIndex: 1,
    explanation: '土星主要由氫與氦組成，平均密度僅約 0.687 g/cm³，小於水的 1.0 g/cm³。',
  },
  {
    id: 'n18',
    category: '宇宙天文',
    question: '人類史上第一位踏上月球表面的太空人是誰？',
    options: ['尤里・加加林', '尼爾・阿姆斯壯', '巴茲・奧爾德林', '麥可・柯林斯'],
    correctIndex: 1,
    explanation: '1969 年阿波羅 11 號任務中，阿姆斯壯踏出人類在月球上的第一步。',
  },
  {
    id: 'n19',
    category: '宇宙天文',
    question: '黑洞周圍一旦連光線都無法逃逸的臨界邊界稱為什麼？',
    options: ['克卜勒軌道', '奧爾特雲', '事件視界', '洛希極限'],
    correctIndex: 2,
    explanation: '進入黑洞「事件視界」（Event Horizon）內側的物質與光線皆無法向外界逃脫。',
  },
  {
    id: 'n20',
    category: '宇宙天文',
    question: '2021 年底發射升空、接替哈伯成為最強紅外線太空望遠鏡的是哪一座？',
    options: ['克卜勒望遠鏡', '詹姆斯・韋伯太空望遠鏡', '史匹哲望遠鏡', '蓋亞探測器'],
    correctIndex: 1,
    explanation: '詹姆斯・韋伯太空望遠鏡（JWST）具備 6.5 公尺鍍金主鏡，能觀測宇宙早期星系。',
  },

  // === 台灣美食 (n21 - n30) ===
  {
    id: 'n21',
    category: '台灣美食',
    question: '台灣夜市經典小吃「珍珠奶茶」中的珍珠粉圓，最傳統主要的原料澱粉來自哪一種植物？',
    options: ['綠豆澱粉', '樹薯粉（木薯澱粉）', '小麥麵粉', '糯米粉'],
    correctIndex: 1,
    explanation: '粉圓之所以擁有獨特的 Q 彈咬勁，主要原料即是樹薯（木薯）澱粉。',
  },
  {
    id: 'n22',
    category: '台灣美食',
    question: '台灣傳統喜餅或伴手禮的「傳統鳳梨酥」，過去內餡為了兼顧口感與成本，常會混入哪一種瓜類熬煮？',
    options: ['絲瓜', '苦瓜', '冬瓜', '木瓜'],
    correctIndex: 2,
    explanation: '傳統台式鳳梨酥常以冬瓜醬搭配鳳梨餡調整甜度與綿密口感，近年則另有 100% 土鳳梨酥流派。',
  },
  {
    id: 'n23',
    category: '台灣美食',
    question: '台灣消暑名物「愛玉凍」是如何不靠煮沸與洋菜粉就在常溫水中凝結成凍的？',
    options: ['加入冰塊急速冷凍', '搓洗愛玉子釋出果膠與水中鈣離子結合', '發酵乳酸菌作用', '拌入蛋白打發'],
    correctIndex: 1,
    explanation: '愛玉子表皮含有豐富果膠與酵素，在含礦物質（鈣/鎂離子）的常溫水中搓洗即可自然凝結。',
  },
  {
    id: 'n24',
    category: '台灣美食',
    question: '下列哪一道料理發源於基隆廟口夜市，是將米漿沿熱鍋邊緣淋一圈烘烤成薄片後再剪段煮湯？',
    options: ['米苔目', '鼎邊趖', '碗粿', '粄條'],
    correctIndex: 1,
    explanation: '「趖」在台語形容米漿沿著鼎邊滑動凝固的樣子，煮成海陸綜合羹湯便是鼎邊趖。',
  },
  {
    id: 'n25',
    category: '台灣美食',
    question: '台灣南部早餐文化代表「台南清燙牛肉湯」，通常最講究使用什麼肉品才能維持鮮甜軟嫩？',
    options: ['冷凍一個月熟成牛', '當日現宰溫體牛', '煙燻牛肉乾', '牛肋條長時間燉煮'],
    correctIndex: 1,
    explanation: '台南牛肉湯取用當日現宰未經冷凍的溫體牛肉片，淋上滾燙高湯瞬間燙熟保留鮮甜。',
  },
  {
    id: 'n26',
    category: '台灣美食',
    question: '夜市人氣小吃「大腸包小腸」，外層的「大腸」實際上是用什麼做成的？',
    options: ['純豬大腸清燉', '糯米腸（米腸）', '大條麵腸', '炸油條'],
    correctIndex: 1,
    explanation: '大腸包小腸是以烤糯米腸切開包入台式香腸，搭配蒜片、酸菜或九層塔。',
  },
  {
    id: 'n27',
    category: '台灣美食',
    question: '花蓮鳳林等地著名的伴手禮「剝皮辣椒」，在製作過程中會先把青辣椒經過什麼處理後再剝皮醃漬？',
    options: ['冷凍結冰', '油炸或烘烤起泡', '日曬七天', '浸泡米酒一年'],
    correctIndex: 1,
    explanation: '青辣椒經高溫快速油炸使外皮與果肉分離，人工剝去外膜後再以醬油湯汁醃漬。',
  },
  {
    id: 'n28',
    category: '台灣美食',
    question: '新竹最負盛名的名產除了米粉之外，還有講求用木槌敲打肉漿打出彈性的「貢丸」，請問「貢」字在台語原意是指什麼？',
    options: ['進貢皇室', '用木棒敲擊捶打', '滾水煮熟', '方形切割'],
    correctIndex: 1,
    explanation: '台語「摃（貢）」意為捶打，傳統做法是將新鮮豬後腿肉槌打成有彈性的肉漿。',
  },
  {
    id: 'n29',
    category: '台灣美食',
    question: '台式夜市「蚵仔煎」中那層透明 QQ 軟軟的粉漿，通常是使用哪兩種粉調配？',
    options: ['地瓜粉（番薯粉）與太白粉', '高筋麵粉與在來米粉', '玉米粉與糯米粉', '綠豆粉與麵茶'],
    correctIndex: 0,
    explanation: '地瓜粉帶來彈牙韌性，搭配少量太白粉或中筋麵粉調漿煎出外酥內 Q 口感。',
  },
  {
    id: 'n30',
    category: '台灣美食',
    question: '台灣產區「凍頂烏龍茶」最早發源於哪一個縣市的鹿谷鄉凍頂山一帶？',
    options: ['嘉義縣', '南投縣', '苗栗縣', '台東縣'],
    correctIndex: 1,
    explanation: '南投縣鹿谷鄉的凍頂山氣候溫潤多霧，是經典烘焙半球形凍頂烏龍茶的原鄉。',
  },

  // === 世界奇觀 (n31 - n40) ===
  {
    id: 'n31',
    category: '世界奇觀',
    question: '被譽為「天空之城」、隱身在安地斯山脈雲霧中的古印加帝國遺跡「馬丘比丘」位於哪個國家？',
    options: ['墨西哥', '秘魯', '智利', '哥倫比亞'],
    correctIndex: 1,
    explanation: '馬丘比丘位於秘魯庫斯科西北方的安地斯山脊上，是世界新七大奇蹟之一。',
  },
  {
    id: 'n32',
    category: '世界奇觀',
    question: '約旦沙漠中整座直接開鑿在玫瑰色砂岩峭壁上的千年古城遺跡稱為什麼？',
    options: ['巴比倫古城', '佩特拉古城', '龐貝古城', '吳哥窟'],
    correctIndex: 1,
    explanation: '佩特拉（Petra）又稱玫瑰古城，是納巴泰王國沿峽谷岩壁雕鑿的首都。',
  },
  {
    id: 'n33',
    category: '世界奇觀',
    question: '橫跨中美洲地峽、以巨大船閘系統讓船隻不需繞道南美洲南端就能往返太平洋與大西洋的運河是？',
    options: ['蘇伊士運河', '巴拿馬運河', '基爾運河', '京杭大運河'],
    correctIndex: 1,
    explanation: '巴拿馬運河大幅縮短美東與美西及亞洲航運距離，是工程史上的奇蹟。',
  },
  {
    id: 'n34',
    category: '世界奇觀',
    question: '太平洋上神秘巨型石像「摩艾石像（Moai）」主要分佈在智利所屬的哪一座島嶼？',
    options: ['大溪地', '復活節島', '關島', '加拉巴哥群島'],
    correctIndex: 1,
    explanation: '復活節島（拉帕努伊島）上有近千尊由古波里尼西亞原住民雕刻的巨型火山岩摩艾石像。',
  },
  {
    id: 'n35',
    category: '世界奇觀',
    question: '土耳其「卡帕多奇亞」以奇特的精靈煙囪岩石地形聞名，遊客最經典的空中體驗是什麼？',
    options: ['雙人高空彈跳', '清晨熱氣球升空', '直升機峽谷穿越', '水上滑翔傘'],
    correctIndex: 1,
    explanation: '卡帕多奇亞清晨百顆熱氣球同時升空俯瞰火山凝灰岩地貌是全球必訪景觀。',
  },
  {
    id: 'n36',
    category: '世界奇觀',
    question: '世界上面積最大、跨越多達 11 個北非國家的熱帶沙漠是哪一座？',
    options: ['戈壁沙漠', '卡拉哈里沙漠', '撒哈拉沙漠', '塔克拉瑪干沙漠'],
    correctIndex: 2,
    explanation: '撒哈拉沙漠面積超過 900 萬平方公里，幾乎與整個美國國土相當。',
  },
  {
    id: 'n37',
    category: '世界奇觀',
    question: '澳洲東北海岸外海綿延超過 2,300 公里、從太空都能看見的最大珊瑚礁群叫什麼？',
    options: ['帛琉水母湖', '大堡礁', '馬爾地夫環礁', '紅海珊瑚牆'],
    correctIndex: 1,
    explanation: '大堡礁（Great Barrier Reef）是地球上最大的活體生物結構自然奇觀。',
  },
  {
    id: 'n38',
    category: '世界奇觀',
    question: '位於中亞兩國交界（現由多數地質探險者造訪於土庫曼），燃燒超過半世紀仍未熄滅的天然氣坑洞俗稱什麼？',
    options: ['翡翠天坑', '地獄之門（達瓦札氣坑）', '無底藍洞', '火神之眼'],
    correctIndex: 1,
    explanation: '達瓦札天然氣坑自 1971 年點燃後持續熊熊燃燒至今，被稱為「地獄之門」。',
  },
  {
    id: 'n39',
    category: '世界奇觀',
    question: '印度阿格拉著名白色大理石建築「泰姬瑪哈陵」，是蒙兀兒皇帝為了紀念誰而耗時二十餘年興建？',
    options: ['開國國王', '愛妃（皇后）', '母親皇太后', '陣亡將軍'],
    correctIndex: 1,
    explanation: '沙賈汗皇帝為紀念摯愛皇后慕塔芝・瑪哈而建，被譽為世界最美愛情建築。',
  },
  {
    id: 'n40',
    category: '世界奇觀',
    question: '位於美國與加拿大邊界、由馬蹄瀑布等三座瀑布組成的北美洲知名大瀑布是哪一座？',
    options: ['伊瓜蘇瀑布', '維多利亞瀑布', '尼加拉瀑布', '安赫爾瀑布'],
    correctIndex: 2,
    explanation: '尼加拉瀑布橫跨美國紐約州與加拿大安大略省，水量極為豐沛壯觀。',
  },

  // === 生活妙招 (n41 - n50) ===
  {
    id: 'n41',
    category: '生活妙招',
    question: '操作乾粉滅火器時的標準四字口訣「拉、瞄、壓、掃」中，第一個動作「拉」是指拉什麼？',
    options: ['拉開門窗', '拉出安全插梢', '拉近火源距離', '拉起噴管'],
    correctIndex: 1,
    explanation: '使用滅火器第一步須先「拉」開握把上的安全插梢，再瞄準火源根部壓下掃射。',
  },
  {
    id: 'n42',
    category: '生活妙招',
    question: '食品包裝上的「有效日期」與「賞味期限（最佳食用期）」在法規與概念上有什麼差別？',
    options: ['完全一樣不能多放一天', '有效日期關乎安全界線；賞味期限主要指風味最佳期間', '賞味期限一到一定會發霉', '有效日期只適用於罐頭'],
    correctIndex: 1,
    explanation: '台灣食藥署規定包裝須標「有效日期」，過期不宜食用；日系「賞味期限」則指品質與風味最佳期間。',
  },
  {
    id: 'n43',
    category: '生活妙招',
    question: '家裡熱水瓶或電熱水壺內壁累積白色硬水垢（碳酸鈣）時，加入哪一種日常天然食材煮沸最容易去除？',
    options: ['食鹽', '檸檬酸或白醋', '小蘇打粉', '沙拉油'],
    correctIndex: 1,
    explanation: '水垢多為鹼性碳酸鹽，使用弱酸性的檸檬酸或白醋即可酸鹼反應溶解清除。',
  },
  {
    id: 'n44',
    category: '生活妙招',
    question: '切洋蔥時容易刺激眼睛流淚，下列哪一種處理小妙招最有助於減少刺激性揮發物質？',
    options: ['邊切邊吹熱風', '先放冷藏冰鎮或沾水切', '用極鈍的刀子壓碎', '先塗抹胡椒粉'],
    correctIndex: 1,
    explanation: '冷藏降溫可降低促淚酶活性並減少硫化物揮發速度，水洗刀具也能吸附部分氣體。',
  },
  {
    id: 'n45',
    category: '生活妙招',
    question: '防曬乳包裝上常見的「SPF 50」數值，主要代表針對哪一種紫外線的防護倍數？',
    options: ['使皮膚曬黑老化的 UVA', '使皮膚曬紅曬傷的 UVB', '紅外線熱能', '螢幕藍光'],
    correctIndex: 1,
    explanation: 'SPF 主要衡量防禦 UVB（引起曬傷曬紅）的能力，而 PA+ 號才代表防禦 UVA（曬黑老化）。',
  },
  {
    id: 'n46',
    category: '生活妙招',
    question: '料理剛煎完東西、還非常滾燙的「不沾鍋」，若立刻拿去沖冷水會有什麼負面影響？',
    options: ['會讓鍋面更亮更滑', '熱脹冷縮容易造成塗層微裂與鍋底變形', '會自動去油漬', '有助於增強不沾效果'],
    correctIndex: 1,
    explanation: '劇烈溫差會破壞不沾塗層附著力並可能使金屬鍋體變形，應待微溫後再用海綿清洗。',
  },
  {
    id: 'n47',
    category: '生活妙招',
    question: '一般家用電冰箱為了兼具保鮮與抑制多數細菌繁殖，冷藏室建議設定在幾度之間最合適？',
    options: ['10°C 至 15°C', '0°C 至 7°C（約 4°C 最佳）', '-5°C 至 -1°C', '16°C 至 20°C'],
    correctIndex: 1,
    explanation: '冷藏溫度維持在 4°C 左右（0–7°C 之間）能有效抑制微生物生長又不使蔬果凍傷。',
  },
  {
    id: 'n48',
    category: '生活妙招',
    question: '要讓手機鋰電池壽命撐得更久，日常充電習慣哪一項觀念最正確？',
    options: ['每次一定要用到完全關機再充', '盡量避免長期滿電過熱或經常電量耗盡至 0%', '邊玩高耗能遊戲邊快充最健康', '放進冷凍庫充電速度最快'],
    correctIndex: 1,
    explanation: '現代鋰電池沒有記憶效應，維持在 20%–80% 區間隨用隨充並避免高溫最能延長循環壽命。',
  },
  {
    id: 'n49',
    category: '生活妙招',
    question: '衣服不小心沾到原子筆油墨時，用哪一種日常用品輕拍墊紙吸拭最常有效溶解？',
    options: ['滾燙開水', '藥用酒精或卸妝油', '雙氧水直接漂白深色衣', '醬油'],
    correctIndex: 1,
    explanation: '油性墨水可溶於酒精或有機溶劑，底部墊紙巾輕拍吸出可避免暈染擴散。',
  },
  {
    id: 'n50',
    category: '生活妙招',
    question: '當建築物室內突然發生強烈地震時，目前消防署最優先宣導的保命三步驟口訣是什麼？',
    options: ['快跑、跳樓、搭電梯', '趴下、掩護、穩住', '開窗、關火、拍影片', '站立、打電話、穿外套'],
    correctIndex: 1,
    explanation: '地震發生當下應立即採取「趴下（Drop）、掩護（Cover）、穩住（Hold on）」護住頭頸。',
  },

  // === 音樂影視 (n51 - n60) ===
  {
    id: 'n51',
    category: '音樂影視',
    question: '為宮崎駿經典動畫《神隱少女》、《龍貓》、《霍爾的移動城堡》譜寫配樂的日本作曲大師是誰？',
    options: ['坂本龍一', '久石讓', '澤野弘之', '菅野洋子'],
    correctIndex: 1,
    explanation: '久石讓與宮崎駿合作超過四十年，創作無數深入人心的吉卜力配樂經典。',
  },
  {
    id: 'n52',
    category: '音樂影視',
    question: '英國傳奇樂團「披頭四」（The Beatles）四位成員排隊走過斑馬線的經典專輯封面叫做什麼？',
    options: ['Let It Be', 'Abbey Road（艾比路）', 'Yellow Submarine', 'Help!'],
    correctIndex: 1,
    explanation: '1969 年發行的《Abbey Road》封面斑馬線至今仍是倫敦熱門打卡聖地。',
  },
  {
    id: 'n53',
    category: '音樂影視',
    question: '美國電影界最高榮譽「奧斯卡金像獎」，獎座小金人官方正式的名稱是什麼？',
    options: ['Golden Globe', 'Academy Award of Merit', 'Palme d’Or', 'Emmy Trophy'],
    correctIndex: 1,
    explanation: '奧斯卡獎正式名稱為「學院功績獎（Academy Award of Merit）」，暱稱 Oscar。',
  },
  {
    id: 'n54',
    category: '音樂影視',
    question: '皮克斯動畫工作室（Pixar）片頭每次都會出來把字母「I」踩扁的招牌吉祥物是什麼？',
    options: ['發條機器人', '跳跳檯燈（頑皮跳跳燈 Luxo Jr.）', '小太空人', '玩具恐龍'],
    correctIndex: 1,
    explanation: '源自 1986 年皮克斯首部電腦動畫短片主角「頑皮跳跳燈（Luxo Jr.）」。',
  },
  {
    id: 'n55',
    category: '音樂影視',
    question: '在大型管弦樂團編制中，負責帶領全團調音（吹出或拉出標準音 A）並坐在指揮左前方的樂團首席通常演奏什麼樂器？',
    options: ['大提琴', '第一小提琴', '法國號', '定音鼓'],
    correctIndex: 1,
    explanation: '管弦樂團首席（Concertmaster）為第一小提琴部首席，演前負責與雙簧管對準全團音高。',
  },
  {
    id: 'n56',
    category: '音樂影視',
    question: '電影院主打高解析度與巨幅沉浸視覺的系統「IMAX」，其英文原意是指什麼？',
    options: ['Infinite Music Audio X', 'Image Maximum（影像極大化）', 'Internal Motion Axis', 'International Movie Arena'],
    correctIndex: 1,
    explanation: 'IMAX 即 Image Maximum 的縮寫，主打超大銀幕與高畫格清晰度體驗。',
  },
  {
    id: 'n57',
    category: '音樂影視',
    question: '台灣音樂盛事「金曲獎」歷史上，獲得最多次「最佳華語男歌手獎」的歌手是哪兩位保持紀錄？',
    options: ['周杰倫與王力宏', '殷正洋與陳奕迅（各 3 座）', '張學友與陶喆', '林俊傑與韋禮安'],
    correctIndex: 1,
    explanation: '殷正洋與陳奕迅皆曾三度奪得金曲獎最佳國語/華語男歌手獎，並列紀錄保持人。',
  },
  {
    id: 'n58',
    category: '音樂影視',
    question: '經典電影《鐵達尼號》主題曲〈My Heart Will Go On〉是由哪一位加拿大天后演唱？',
    options: ['惠妮・休斯頓', '瑪麗亞・凱莉', '席琳・狄翁', '泰勒絲'],
    correctIndex: 2,
    explanation: '席琳・狄翁（Celine Dion）演唱的這首抒情經典橫掃葛萊美與奧斯卡最佳原創歌曲。',
  },
  {
    id: 'n59',
    category: '音樂影視',
    question: '標準 88 鍵鋼琴的音域從最低音到最高音，一共橫跨了幾個完整的「八度」再多一點？',
    options: ['5 個八度', '7 個八度又多 3 個音', '10 個八度', '12 個八度'],
    correctIndex: 1,
    explanation: '標準 88 鍵鋼琴共有 7 又 1/4 個八度（A0 到 C8）。',
  },
  {
    id: 'n60',
    category: '音樂影視',
    question: '莫札特生涯最後完成的經典歌劇，劇中以「夜后」超高花腔女高音詠嘆調聞名的是哪一部？',
    options: ['《費加洛的婚禮》', '《魔笛》', '《唐・喬望尼》', '《杜蘭朵公主》'],
    correctIndex: 1,
    explanation: '《魔笛》（Die Zauberflöte）中的夜后詠嘆調以極具戲劇張力的超高音 F6 聞名樂壇。',
  },

  // === 科學奧秘 (n61 - n70) ===
  {
    id: 'n61',
    category: '科學奧秘',
    question: '海洋聰明生物「章魚」身體裡總共有幾顆心臟在運作？',
    options: ['1 顆', '2 顆', '3 顆', '5 顆'],
    correctIndex: 2,
    explanation: '章魚有 3 顆心臟：兩顆負責把血液打向兩側鰓部換氣，一顆負責把血液輸送到全身。',
  },
  {
    id: 'n62',
    category: '科學奧秘',
    question: '北極熊雖然看起來全身雪白，但牠們的毛髮在顯微鏡下其實是什麼顏色，且皮膚是什麼顏色？',
    options: ['白色實心毛＋粉紅皮膚', '透明中空毛＋黑色皮膚', '淺黃毛＋藍色皮膚', '銀灰毛＋白色皮膚'],
    correctIndex: 1,
    explanation: '北極熊毛髮透明中空能散射光線呈現白色並保溫，底下的皮膚其實是黑色以利吸收太陽熱能。',
  },
  {
    id: 'n63',
    category: '科學奧秘',
    question: '工蜂找到豐富花蜜飛回蜂巢後，會跳著名的「搖擺舞（Waggle Dance）」來告訴同伴什麼資訊？',
    options: ['天敵是否靠近', '花蜜相對於太陽的方向與距離', '蜂王今天的體重', '下雨的倒數時間'],
    correctIndex: 1,
    explanation: '奧地利生物學家卡爾・馮・弗里希發現蜜蜂靠搖擺角度傳達方向、擺動時間傳達距離，因此獲諾貝爾獎。',
  },
  {
    id: 'n64',
    category: '科學奧秘',
    question: '水黽（水蜘蛛）為什麼能夠輕盈地站在水面行走而不會沉下去？',
    options: ['牠會朝下方噴氣浮起', '利用水的表面張力與腳上疏水性細毛', '體內充滿氦氣囊', '腳底分泌油脂黏住水面'],
    correctIndex: 1,
    explanation: '水黽足部有奈米級防水纖毛，搭配水分子的表面張力就能穩穩支撐身體不破水面。',
  },
  {
    id: 'n65',
    category: '科學奧秘',
    question: '我們常吃的「香蕉」因為富含哪一種元素的微量天然同位素，而常被物理老師用來舉例微弱天然輻射？',
    options: ['鈾-235', '鉀-40（K-40）', '碳-14', '鈷-60'],
    correctIndex: 1,
    explanation: '香蕉富含鉀離子，其中極微量的天然鉀-40 具放射性，科學家甚至發明過「香蕉等效劑量」做科普比喻。',
  },
  {
    id: 'n66',
    category: '科學奧秘',
    question: '自由女神像最初完工時其實是閃亮的紅銅色，後來變成現在看到的藍綠色是因為表面發生了什麼變化？',
    options: ['人工重新漆上綠色油漆', '銅與空氣水氣長期氧化形成銅綠（鹼式碳酸銅）', '海鳥排泄物染色', '海藻附著生長'],
    correctIndex: 1,
    explanation: '銅在潮濕空氣中逐漸氧化生成緻密的綠鏽保護層（銅綠），反而能防止內部繼續腐蝕。',
  },
  {
    id: 'n67',
    category: '科學奧秘',
    question: '生物體遺傳物質 DNA 在細胞內呈現的經典立體結構是由哪兩位科學家於 1953 年共同提出？',
    options: ['牛頓與虎克', '華生與克里克（雙螺旋結構）', '巴斯德與孟德爾', '達爾文與拉馬克'],
    correctIndex: 1,
    explanation: '華生與克里克結合羅莎琳・富蘭克林的 X 光繞射照片，發表了 DNA 雙螺旋模型。',
  },
  {
    id: 'n68',
    category: '科學奧秘',
    question: '變色龍能夠迅速改變體表顏色，除了偽裝之外，最主要其實常受到牠哪種狀態的影響？',
    options: ['剛吃飽的重量', '情緒變化、體溫調節與求偶訊號', '聽見的聲音頻率', '喝水的多寡'],
    correctIndex: 1,
    explanation: '變色龍透過調節皮膚奈米晶體排列來變色，主要用於表達緊張、憤怒、社交與調節體溫。',
  },
  {
    id: 'n69',
    category: '科學奧秘',
    question: '南極帝王企鵝在零下數十度的暴風雪中，整個族群會擠成一團並輪流移動位置，這主要是為了什麼？',
    options: ['搶奪食物', '共同禦寒並讓外側企鵝輪流換到溫暖內圈', '躲避北極熊', '練習跳舞儀式'],
    correctIndex: 1,
    explanation: '企鵝群聚取暖時會緩慢像波浪般輪替，確保每隻企鵝都能分攤吹風與進內圈保暖的機會。',
  },
  {
    id: 'n70',
    category: '科學奧秘',
    question: '日常中為什麼切開蘋果放置一段時間後，果肉表面會慢慢變成褐色？',
    options: ['水分蒸發結晶', '果肉中的多酚氧化酶接觸氧氣發生褐變反應', '果糖變成焦糖', '光線漂白逆轉'],
    correctIndex: 1,
    explanation: '細胞破裂後多酚類物質在多酚氧化酶催化下與空氣中氧氣反應生成褐色素，滴檸檬汁可抑制。',
  },

  // === 歷史秘辛 (n71 - n80) ===
  {
    id: 'n71',
    category: '歷史秘辛',
    question: '幫助現代語言學家成功破譯古埃及失傳「象形文字」的關鍵三語對照石碑叫什麼名字？',
    options: ['漢摩拉比法典碑', '羅塞塔石碑', '死海古卷', '居魯士圓柱'],
    correctIndex: 1,
    explanation: '羅塞塔石碑同時刻有古埃及象形文、世俗體與古希臘文，讓商博良得以比對破譯。',
  },
  {
    id: 'n72',
    category: '歷史秘辛',
    question: '中國北宋時期，發明「泥活字印刷術」大大推動人類知識傳播的工匠是誰？',
    options: ['蔡倫', '畢昇', '沈括', '張衡'],
    correctIndex: 1,
    explanation: '北宋慶曆年間畢昇發明膠泥活字印刷術，比歐洲古騰堡早約四百年（沈括《夢溪筆談》有記載）。',
  },
  {
    id: 'n73',
    category: '歷史秘辛',
    question: '西元 79 年義大利古羅馬城鎮「龐貝城」在一夜之間被掩埋凍結在歷史中，禍首是哪一座火山噴發？',
    options: ['埃特納火山', '維蘇威火山', '聖海倫火山', '富士山'],
    correctIndex: 1,
    explanation: '維蘇威火山劇烈噴發降下厚重火山灰與碎屑流，將龐貝與赫庫蘭尼姆古城完整封存。',
  },
  {
    id: 'n74',
    category: '歷史秘辛',
    question: '大航海時代中，率領船隊從西班牙出發並最終完成人類史上第一次「環球航行」證實地球是圓的航海家船隊是誰主導啟航？',
    options: ['哥倫布', '達伽馬', '麥哲倫', '庫克船長'],
    correctIndex: 2,
    explanation: '麥哲倫於 1519 年率領船隊出發，雖於菲律賓身亡，餘部由艾爾卡諾率維多利亞號完成首度環球航行。',
  },
  {
    id: 'n75',
    category: '歷史秘辛',
    question: '號稱「永不沉沒」的豪華郵輪鐵達尼號，是在哪一年首航撞上冰山而沉沒於北大西洋？',
    options: ['1898 年', '1912 年', '1925 年', '1939 年'],
    correctIndex: 1,
    explanation: '鐵達尼號於 1912 年 4 月 14 日夜裡撞上冰山，隔日凌晨沉沒。',
  },
  {
    id: 'n76',
    category: '歷史秘辛',
    question: '明朝永樂年間派遣鄭和率領龐大船隊「七下西洋」，船隊最遠曾經抵達非洲哪一帶？',
    options: ['南非好望角', '東非索馬利亞與肯亞沿岸', '西非迦納海岸', '北非摩洛哥'],
    correctIndex: 1,
    explanation: '鄭和船隊跨越印度洋，最遠抵達紅海與東非沿岸（如木骨都束、麻林等地）並帶回長頸鹿等貢品。',
  },
  {
    id: 'n77',
    category: '歷史秘辛',
    question: '開啟十八世紀英國第一次「工業革命」、使工廠脫離水力限制的最關鍵動力機械改良是哪一項？',
    options: ['內燃機汽車', '瓦特改良蒸汽機', '交流電發電機', '飛機螺旋槳'],
    correctIndex: 1,
    explanation: '詹姆斯・瓦特改良分離冷凝器後的蒸汽機，成為工廠、礦場與鐵路的強大動力核心。',
  },
  {
    id: 'n78',
    category: '歷史秘辛',
    question: '古希臘舉辦古代奧林匹克運動會期間，各城邦必須共同遵守哪一項神聖約定？',
    options: ['全部免除稅金', '神聖休戰（停火確保選手與觀眾安全往返）', '禁止飲用葡萄酒', '必須交換人質'],
    correctIndex: 1,
    explanation: '奧林匹克神聖休戰確保各地選手與觀賽民眾能平安抵達奧林匹亞並返家。',
  },
  {
    id: 'n79',
    category: '歷史秘辛',
    question: '中國歷史上第一位統一文字（小篆）、貨幣與度量衡的皇帝是誰？',
    options: ['漢武帝', '秦始皇', '唐太宗', '隋文帝'],
    correctIndex: 1,
    explanation: '秦始皇嬴政於西元前 221 年滅六國統一中原，推行「書同文、車同軌」等統一制度。',
  },
  {
    id: 'n80',
    category: '歷史秘辛',
    question: '臺灣最早通車營運、貫穿南北部的「縱貫線鐵路」全線貫通是於哪一個時期完成？',
    options: ['清領劉銘傳時期', '日治時期（1908 年）', '1950 年代', '1970 年十大建設'],
    correctIndex: 1,
    explanation: '劉銘傳興建基隆至新竹段，而基隆至高雄全線縱貫鐵路於 1908 年日治時期正式貫通。',
  },

  // === 體育競技 (n81 - n90) ===
  {
    id: 'n81',
    category: '體育競技',
    question: '世界網球「四大滿貫」賽事中，唯一在「草地」球場舉辦、歷史最悠久的是哪一項？',
    options: ['澳洲網球公開賽', '法國網球公開賽', '溫布頓網球錦標賽', '美國網球公開賽'],
    correctIndex: 2,
    explanation: '四大滿貫場地：澳網與美網為硬地、法網為紅土、溫布頓為經典草地球場。',
  },
  {
    id: 'n82',
    category: '體育競技',
    question: '標準「馬拉松」全程路跑比賽的國際規定距離是多少公里？',
    options: ['38.5 公里', '40.0 公里', '42.195 公里', '45.5 公里'],
    correctIndex: 2,
    explanation: '源自 1908 年倫敦奧運從溫莎城堡跑到白城體育場的距離，後來定為 42.195 公里（26 英里 385 碼）。',
  },
  {
    id: 'n83',
    category: '體育競技',
    question: '棒球比賽中，投手要達成難度極高的「完全比賽（Perfect Game）」，必須滿足什麼條件？',
    options: ['投出 27 次三振', '整場 9 局讓對方 27 上 27 下，無人安打、無保送且無失誤上壘', '沒有被擊出全壘打', '打者全隊都敲出安打'],
    correctIndex: 1,
    explanation: '完全比賽比無安打比賽更嚴苛：整場比賽對方打者無任何一人能踏上一壘（無安打、無四壞、無觸身、無失誤）。',
  },
  {
    id: 'n84',
    category: '體育競技',
    question: '奧林匹克五環標誌由藍、黃、黑、綠、紅五種顏色組成，它們與奧運會旗底色合起來當初的設計理念是什麼？',
    options: ['代表五種運動器材', '涵蓋當時世界所有國家國旗上能找到的顏色', '象徵地球五大海洋', '隨機挑選的幸運色'],
    correctIndex: 1,
    explanation: '現代奧運之父顧拜旦設計五環象徵五大洲團結，且 5 色加白色底旗涵蓋當時所有參賽國國旗色彩。',
  },
  {
    id: 'n85',
    category: '體育競技',
    question: '桌球（乒乓球）現行國際規則中，每一局通常先得幾分且領先 2 分即可贏下該局？',
    options: ['11 分', '15 分', '21 分', '25 分'],
    correctIndex: 0,
    explanation: '桌球自 2001 年起由 21 分制改為每局 11 分制，使比賽節奏更緊湊刺激。',
  },
  {
    id: 'n86',
    category: '體育競技',
    question: '高爾夫球術語中，比該洞標準桿（Par）少一桿進洞稱為什麼？',
    options: ['老鷹（Eagle）', '小鳥（Birdie）', '柏忌（Bogey）', '一桿進洞（Ace）'],
    correctIndex: 1,
    explanation: '少 1 桿稱 Birdie（小鳥球）、少 2 桿稱 Eagle（老鷹球）、多 1 桿稱 Bogey（柏忌）。',
  },
  {
    id: 'n87',
    category: '體育競技',
    question: '奧運游泳比賽裡的「自由式」項目，在正式規則上其實意味著什麼？',
    options: ['只能游捷泳', '選手可以使用幾乎任何想游的泳姿（通常大家選最快的捷泳）', '必須雙腳綁住游泳', '每 50 公尺要換一種泳姿'],
    correctIndex: 1,
    explanation: '「自由式」本意是泳姿自由選擇，只是因為捷泳速度最快，所有選手都會游捷泳。',
  },
  {
    id: 'n88',
    category: '體育競技',
    question: '四年一度的 FIFA 世界盃足球賽中，頒發給整屆賽事「進球數最多球員」的個人獎項稱為什麼？',
    options: ['金球獎', '金靴獎', '金手套獎', '公平競爭獎'],
    correctIndex: 1,
    explanation: '金靴獎頒給進球最多（射手王）、金球獎頒給最佳球員、金手套獎頒給最佳門將。',
  },
  {
    id: 'n89',
    category: '體育競技',
    question: 'F1 一級方程式賽車進維修站（Pit Stop）替換四顆輪胎，頂尖車隊通常能在大約幾秒內完成？',
    options: ['15 秒以上', '8 到 10 秒', '2 到 3 秒內', '至少 30 秒'],
    correctIndex: 2,
    explanation: '現代 F1 車隊訓練有素的維修團隊可在約 1.8 至 2.5 秒內極限完成四輪拆裝換胎。',
  },
  {
    id: 'n90',
    category: '體育競技',
    question: 'NBA 與國際籃球比賽中，「進攻方球員停留在禁區（油漆區）內」超過幾秒會被吹進攻三秒違例？',
    options: ['3 秒', '5 秒', '8 秒', '10 秒'],
    correctIndex: 0,
    explanation: '進攻球員不能在對方罰球區（禁區）內連續停留超過 3 秒，否則喪失球權。',
  },

  // === 財經邏輯 (n91 - n100) ===
  {
    id: 'n91',
    category: '財經邏輯',
    question: '心理學與經濟決策常提到的「沈沒成本謬誤（Sunk Cost Fallacy）」是指哪一種行為？',
    options: ['把錢存進海底銀行', '因為已經投入了無法收回的時間或金錢，明知繼續下去會虧損卻捨不得停止', '只買最便宜的商品', '完全不考慮未來通貨膨脹'],
    correctIndex: 1,
    explanation: '例如難看的電影因已花錢買票而硬坐完、或虧損投資不願停損，理性決策應著眼未來而非過去已花費的成本。',
  },
  {
    id: 'n92',
    category: '財經邏輯',
    question: '投資理財常利用「定期定額」在股市下跌買進更多單位、漲回時獲利的現象，常被畫成什麼形狀的曲線？',
    options: ['死亡交叉線', '微笑曲線', '垂直斷崖線', '螺旋線'],
    correctIndex: 1,
    explanation: '在價格先跌後漲呈 V 或 U 型時持續定期扣款，低檔累積低成本籌碼，反彈後更快轉虧為盈，稱為微笑曲線。',
  },
  {
    id: 'n93',
    category: '財經邏輯',
    question: '股票估值指標「本益比（P/E Ratio）」是用「股價」除以哪一個數值算出來的？',
    options: ['每股淨值', '每股盈餘（EPS）', '總負債金額', '每日成交量'],
    correctIndex: 1,
    explanation: '本益比 = 每股市價 ÷ 每股盈餘（EPS），可粗略看成依目前獲利水準約需幾年回本。',
  },
  {
    id: 'n94',
    category: '財經邏輯',
    question: '知名自然數列「費波那契數列」前幾項為 1, 1, 2, 3, 5, 8, 13，請問下一個數字是多少？',
    options: ['18', '20', '21', '26'],
    correctIndex: 2,
    explanation: '費波那契數列規則為「前兩項之和等於下一項」：8 + 13 = 21。',
  },
  {
    id: 'n95',
    category: '財經邏輯',
    question: '拋擲兩顆公正的六面骰子，點數相加總和出現機率最高（最容易擲出）的是哪一個數字？',
    options: ['2', '6', '7', '12'],
    correctIndex: 2,
    explanation: '兩顆骰子共 36 種組合中，總和為 7 共有 (1,6),(2,5),(3,4),(4,3),(5,2),(6,1) 多達 6 種組合，機率最高（1/6）。',
  },
  {
    id: 'n96',
    category: '財經邏輯',
    question: '某商品原價 1,000 元，老闆先漲價 20%，過幾天再宣布打 8 折促銷，請問最後售價與原價相比如何？',
    options: ['剛好還是 1,000 元', '比原價更便宜（960 元）', '比原價更貴（1,040 元）', '變成 800 元'],
    correctIndex: 1,
    explanation: '1000 × 1.2 = 1200 元；再打 8 折為 1200 × 0.8 = 960 元，比原價少了 40 元！',
  },
  {
    id: 'n97',
    category: '財經邏輯',
    question: '經濟學說的「機會成本（Opportunity Cost）」正確定義是指什麼？',
    options: ['購買東西付出的現金小費', '做出某個選擇時，所放棄的所有其他選項中「價值最高」的那一個', '銀行申請貸款的開辦手續費', '公司員工的加班費總和'],
    correctIndex: 1,
    explanation: '資源有限下選擇 A 就必須放棄 B，被放棄的最高價值選項就是選擇 A 的機會成本。',
  },
  {
    id: 'n98',
    category: '財經邏輯',
    question: '在資產配置裡，「不要把所有的雞蛋放在同一個籃子裡」是在強調哪一項投資原則？',
    options: ['集中火力重壓飆股', '分散投資降低單一風險', '全部換成實體現金放床底', '每天頻繁當沖交易'],
    correctIndex: 1,
    explanation: '透過分散配置不同產業或資產類別（如股、債、ETF），能降低單一事件重創整體資產的風險。',
  },
  {
    id: 'n99',
    category: '財經邏輯',
    question: '「72 法則」是用來估算複利翻倍年數：如果某筆定期投資年化報酬率為 6%，本金大約幾年可以翻倍？',
    options: ['6 年', '9 年', '12 年', '18 年'],
    correctIndex: 2,
    explanation: '72 ÷ 6 = 12 年，複利之下約 12 年可讓本金成長為兩倍。',
  },
  {
    id: 'n100',
    category: '財經邏輯',
    question: '邏輯謎題：比賽跑步時，如果你在終點前成功超越了「第二名」，請問你現在是第幾名？',
    options: ['第一名', '第二名', '第三名', '第四名'],
    correctIndex: 1,
    explanation: '超越第二名只會取代他的位置成為「第二名」，第一名還跑在前面喔！',
  },
];

// Deterministically balance TRIVIA_BANK so A/B/C/D each appear 25% of the time statically
export const TRIVIA_BANK: TriviaQuestion[] = [
  ...RAW_TRIVIA_BANK,
  ...EXTRA_TRIVIA_QUESTIONS,
].map((q, idx) => {
  const targetIndex = idx % 4;
  if (q.correctIndex === targetIndex) return q;
  const rotated: [string, string, string, string] = [...q.options] as [
    string,
    string,
    string,
    string,
  ];
  const prevAtTarget = rotated[targetIndex];
  rotated[targetIndex] = rotated[q.correctIndex];
  rotated[q.correctIndex] = prevAtTarget;
  return {
    ...q,
    options: rotated,
    correctIndex: targetIndex,
  };
});

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function shuffleQuestionOptions(q: TriviaQuestion): TriviaQuestion {
  const indices = shuffleArray([0, 1, 2, 3]);
  const nextOptions: [string, string, string, string] = [
    q.options[indices[0]],
    q.options[indices[1]],
    q.options[indices[2]],
    q.options[indices[3]],
  ];
  const nextCorrectIndex = indices.indexOf(q.correctIndex);
  return {
    ...q,
    options: nextOptions,
    correctIndex: nextCorrectIndex,
  };
}

/**
 * Picks questions while strongly prioritizing:
 * 1) Unseen questions (not in excludeIds)
 * 2) Distinct categories within the same match
 * 3) Uniform 25% option shuffling across A/B/C/D
 */
export function pickMatchQuestions(
  count: number = GAME_CONFIG.QUESTIONS_PER_MATCH,
  excludeIds?: Iterable<string>,
): TriviaQuestion[] {
  const excluded = new Set(excludeIds ?? []);
  const freshPool = TRIVIA_BANK.filter((q) => !excluded.has(q.id));
  const primaryPool = freshPool.length >= count ? freshPool : [...TRIVIA_BANK];

  const byCat = new Map<TriviaCategory, TriviaQuestion[]>();
  for (const q of shuffleArray(primaryPool)) {
    const list = byCat.get(q.category) ?? [];
    list.push(q);
    byCat.set(q.category, list);
  }

  const chosen: TriviaQuestion[] = [];
  const chosenIds = new Set<string>();

  for (const cat of shuffleArray([...byCat.keys()])) {
    if (chosen.length >= count) break;
    const list = byCat.get(cat);
    if (list && list.length > 0) {
      const pick = list[0];
      chosen.push(pick);
      chosenIds.add(pick.id);
    }
  }

  if (chosen.length < count) {
    for (const q of shuffleArray(primaryPool)) {
      if (chosen.length >= count) break;
      if (!chosenIds.has(q.id)) {
        chosen.push(q);
        chosenIds.add(q.id);
      }
    }
  }

  return chosen.map(shuffleQuestionOptions);
}
