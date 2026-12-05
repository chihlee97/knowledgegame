import React from 'react';
import { BOSS_PROFILES, type BossRecordStats } from '../shared/gameData';

interface PunishmentSummaryTableProps {
  bossStats: Record<string, BossRecordStats>;
  mpStats: BossRecordStats;
}

export const PunishmentSummaryTable: React.FC<PunishmentSummaryTableProps> = ({
  bossStats,
  mpStats,
}) => {
  const bossTotals = BOSS_PROFILES.reduce(
    (acc, boss) => {
      const s = bossStats[boss.id];
      if (!s) return acc;
      return {
        spankGiven: acc.spankGiven + s.spankedBoss,
        spankReceived: acc.spankReceived + s.spankedByBoss,
      };
    },
    { spankGiven: 0, spankReceived: 0 },
  );

  const totalSpankGiven = bossTotals.spankGiven + mpStats.spankedBoss;
  const totalSpankReceived = bossTotals.spankReceived + mpStats.spankedByBoss;

  return (
    <section className="rounded-2xl border border-slate-700/80 bg-[#162038] p-6">
      <div className="border-b border-slate-800 pb-4">
        <h2 className="text-xl font-black text-white">打屁股 / 被打屁股 統計總計</h2>
        <p className="mt-1 text-xs text-slate-400">
          統計全部關主挑戰與連線對戰的累計懲罰總次數
        </p>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 px-5 py-4">
          <div className="text-xs font-bold text-emerald-300">親手打屁股總次數</div>
          <div className="font-mono-num mt-1.5 text-3xl font-black text-emerald-400 tabular-nums">
            {totalSpankGiven} 次
          </div>
        </div>

        <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 px-5 py-4">
          <div className="text-xs font-bold text-rose-300">曾被打屁股總次數</div>
          <div className="font-mono-num mt-1.5 text-3xl font-black text-rose-400 tabular-nums">
            {totalSpankReceived} 次
          </div>
        </div>
      </div>
    </section>
  );
};
