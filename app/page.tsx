"use client";

import { useState } from "react";
import Link from "next/link";
import { Beer, ClipboardList, Settings, User, ChevronDown, ChefHat } from "lucide-react";
import { usePub, PubProvider } from "@/lib/pub-context";

function PortalContent() {
  const { settings, menu } = usePub();
  const [selectedTable, setSelectedTable] = useState<string>("");

  const tables = Array.from({ length: settings.maxTableNo }, (_, i) => i + 1);

  return (
    <div className="min-h-screen bg-slate-950 flex items-center justify-center p-6 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-slate-900 via-slate-950 to-black">
      <div className="w-full max-w-4xl grid md:grid-cols-2 gap-8">

        {/* Guest Section */}
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-sky-600 to-blue-600 rounded-3xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
          <div className="relative bg-slate-900/80 backdrop-blur-xl border border-slate-800 rounded-3xl p-6 h-full flex flex-col items-center text-center shadow-2xl">
            <h1 className="text-2xl font-bold text-white mb-3">손님 전용</h1>
            <p className="text-slate-400 text-xs mb-6 leading-relaxed">
              본인의 테이블 번호를 선택한 후<br />메뉴를 주문해 주세요.
            </p>

            {/* Table Selection Dropdown */}
            <div className="w-full mb-4 relative group/select">
              <select
                value={selectedTable}
                onChange={(e) => setSelectedTable(e.target.value)}
                className="w-full bg-slate-800 border border-slate-700 text-white font-bold py-4 px-6 rounded-2xl appearance-none cursor-pointer focus:outline-none focus:ring-2 focus:ring-sky-500 transition-all"
              >
                <option value="" disabled>테이블 번호 선택</option>
                {tables.map(num => (
                  <option key={num} value={num}>{num}번 테이블</option>
                ))}
              </select>
              <ChevronDown className="absolute right-5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none group-hover/select:text-sky-400 transition-colors" />
            </div>

            {selectedTable ? (
              <Link
                href={`/order/${selectedTable}`}
                className="w-full bg-sky-600 hover:bg-sky-500 text-white font-bold py-4 rounded-2xl transition-all flex items-center justify-center gap-2 group-hover:scale-[1.02] shadow-lg shadow-sky-900/20"
              >
                <Beer className="w-5 h-5" />
                주문 페이지로 이동
              </Link>
            ) : (
              <button
                disabled
                className="w-full bg-slate-800 text-slate-500 font-bold py-4 rounded-2xl cursor-not-allowed flex items-center justify-center gap-2"
              >
                <Beer className="w-5 h-5" />
                테이블을 선택하세요
              </button>
            )}
          </div>
        </div>

        {/* Admin Section */}
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-orange-600 to-red-600 rounded-3xl blur opacity-25 group-hover:opacity-50 transition duration-1000 group-hover:duration-200"></div>
          <div className="relative bg-slate-900/80 backdrop-blur-xl border border-slate-800 rounded-3xl p-6 h-full flex flex-col items-center text-center shadow-2xl">

            <h1 className="text-2xl font-bold text-white mb-4">관리자 모드</h1>

            <div className="w-full space-y-3 mb-4">
              <Link
                href="/kds"
                className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3.5 rounded-2xl transition-all flex items-center justify-center gap-3 border border-slate-700 hover:border-orange-500/50 group/btn"
              >
                <ClipboardList className="w-4 h-4 text-orange-400 group-hover/btn:scale-110 transition-transform" />
                전체 주문 관제
              </Link>

            </div>

            <div className="w-full border-t border-slate-800 pt-4 mt-auto">
              <p className="text-slate-400 text-xs font-bold mb-3 flex items-center justify-center gap-2">
                <ChefHat className="w-4 h-4" />
                파트별 주문 현황판
              </p>
              <div className="grid grid-cols-2 gap-2">
                {menu.slice(0, 8).map(m => (
                  <Link
                    key={m.id}
                    href={`/kds/chef?menu=${m.id}`}
                    className="bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] font-bold p-2.5 rounded-xl border border-slate-700 hover:border-red-500/50 flex flex-col items-center justify-center gap-1 transition-all"
                  >
                    <span className="truncate w-full text-center">{m.name}</span>
                  </Link>
                ))}
                {/* 주류 그룹 버튼 (ID 9, 10) */}
                <Link
                  href="/kds/chef?menu=9,10"
                  className="col-span-2 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-[10px] font-bold p-3 rounded-xl border border-slate-700 hover:border-red-500/50 flex items-center justify-center gap-2 transition-all"
                >
                  <Beer className="w-4 h-4 text-amber-400" />
                  <span>주류 (맥주/소주)</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}

export default function PortalPage() {
  return (
    <PubProvider>
      <PortalContent />
    </PubProvider>
  );
}
