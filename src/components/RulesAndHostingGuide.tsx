import React from 'react';
import { Coins, Sparkles } from 'lucide-react';

export const RulesAndHostingGuide: React.FC = () => {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-6">
      <section className="rounded-2xl border border-slate-700/70 bg-[#162038] p-6 shadow-xl">
        <div className="flex items-center gap-2.5">
          <Coins className="h-5 w-5 text-amber-400" />
          <h2 className="text-xl font-black text-white">超級智慧王「連對 × 分差破產」規則說明</h2>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">
          超級智慧王採「每題限時 5 秒、單題答錯不扣錢，局末依連續答對與分數差距一次結算」的高張力規則：只要連對被中斷，對手的連對倍率就會瞬間拉開分差，隨時可能讓你或關主一局直接破產（破產後可領取 $500 重振資金再戰）。
        </p>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-700 text-xs text-slate-400">
                <th className="py-2.5 pr-4 font-semibold">遊戲機制</th>
                <th className="py-2.5 pl-4 font-semibold text-amber-300">規則說明</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              <tr>
                <td className="py-3 pr-4 font-bold text-white whitespace-nowrap">開局押注</td>
                <td className="py-3 pl-4">進場依關卡扣繳押注（$200–$6,000）進入獎金池</td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white whitespace-nowrap">答錯單題</td>
                <td className="py-3 pl-4 font-semibold text-emerald-300">
                  不直接扣錢，但連對 Combo 立即歸零！
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white whitespace-nowrap">連續答對加成</td>
                <td className="py-3 pl-4 font-semibold text-amber-300">
                  2 連對 ×1.3、3 連對 ×1.6、4 連對 ×2.0、5 連對 ×2.5 積分暴衝
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white whitespace-nowrap">結算賠款公式</td>
                <td className="py-3 pl-4 font-semibold text-rose-300">
                  敗方賠款 ＝ 分數差距 × 1.2 × 勝方最高連對係數（最高 ×2.0）
                </td>
              </tr>
              <tr>
                <td className="py-3 pr-4 font-bold text-white whitespace-nowrap">破產與隱藏條件</td>
                <td className="py-3 pl-4 font-semibold text-rose-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      結算現金 ≤ $0 即宣告破產；在特定壓制條件下即使扣款後仍有餘額也可能直接破產——至於破產後究竟會發生什麼事，就留待你在對戰舞台親自揭曉！
                    </span>
                  </span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};

