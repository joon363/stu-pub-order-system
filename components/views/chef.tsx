"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import { usePub } from "@/lib/pub-context";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle,
  RotateCcw,
  ChefHat,
  Eye,
  EyeOff,
  Filter,
  ChevronDown
} from "lucide-react";

function useElapsedSeconds(createdAt: number) {
  const [elapsed, setElapsed] = useState(Math.floor((Date.now() - createdAt) / 1000));
  useEffect(() => {
    const id = setInterval(() => {
      setElapsed(Math.floor((Date.now() - createdAt) / 1000));
    }, 1000);
    return () => clearInterval(id);
  }, [createdAt]);
  return elapsed;
}

function formatElapsed(secs: number) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

export default function ChefPage() {
  const { menu, orders, settings, tickKitchenItem, tickAllKitchenItem, untickKitchenItem } = usePub();
  const searchParams = useSearchParams();

  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  const [showPin, setShowPin] = useState(false);

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [selectedMenus, setSelectedMenus] = useState<Set<string>>(new Set());

  const [flash, setFlash] = useState(false);
  const lastMaxTime = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Initialize audio
  useEffect(() => {
    audioRef.current = new Audio("/bell.mp3");
  }, []);

  // Initialize selected menus from URL
  useEffect(() => {
    const menus = searchParams.get("menu");
    if (menus) {
      const menuIds = menus.split(",");
      setSelectedMenus(new Set(menuIds));
    }
  }, [searchParams]);

  const allActiveOrders = useMemo(() => orders.filter((o) => o.status === "active"), [orders]);

  useEffect(() => {
    if (!isAuthenticated) return;

    // Detect new orders that match the filter
    const newestTime = allActiveOrders.length > 0
      ? Math.max(...allActiveOrders.map(o => o.createdAt))
      : 0;

    if (lastMaxTime.current > 0 && newestTime > lastMaxTime.current) {
      const hasNewWatchedItems = allActiveOrders.some(order =>
        order.createdAt > lastMaxTime.current &&
        (selectedMenus.size === 0 || order.items.some((item: any) => selectedMenus.has(item.menuId)))
      );

      if (hasNewWatchedItems) {
        setFlash(true);
        audioRef.current?.play().catch(() => { });
        setTimeout(() => setFlash(false), 800);
      }
    }

    if (newestTime > 0) {
      lastMaxTime.current = newestTime;
    }
  }, [allActiveOrders, isAuthenticated, selectedMenus]);

  const toggleMenuFilter = (id: string) => {
    const next = new Set(selectedMenus);
    if (next.has(id)) {
      next.delete(id);
    } else {
      next.add(id);
    }
    setSelectedMenus(next);
  };

  // Active items (remaining > 0)
  const activeItems = useMemo(() => {
    const items: any[] = [];
    allActiveOrders.forEach(order => {
      order.items.forEach(item => {
        if (item.remainingQuantity > 0 && (selectedMenus.size === 0 || selectedMenus.has(item.menuId))) {
          items.push({ order, item });
        }
      });
    });
    items.sort((a, b) => a.order.createdAt - b.order.createdAt);
    return items;
  }, [allActiveOrders, selectedMenus]);

  // Done items (remaining === 0)
  const doneItems = useMemo(() => {
    const items: any[] = [];
    allActiveOrders.forEach(order => {
      order.items.forEach(item => {
        if (item.remainingQuantity === 0 && (selectedMenus.size === 0 || selectedMenus.has(item.menuId))) {
          items.push({ order, item });
        }
      });
    });
    items.sort((a, b) => b.order.createdAt - a.order.createdAt);
    return items;
  }, [allActiveOrders, selectedMenus]);

  // Summary of what needs to be made
  const summary = useMemo(() => {
    const acc: Record<string, { name: string; count: number }> = {};
    activeItems.forEach(({ item }) => {
      if (!acc[item.menuId]) {
        acc[item.menuId] = { name: item.name, count: 0 };
      }
      acc[item.menuId].count += item.remainingQuantity;
    });
    return Object.values(acc).sort((a, b) => b.count - a.count);
  }, [activeItems]);

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl p-8 w-full max-w-sm text-center">
          <div className="w-16 h-16 bg-red-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-red-500/20">
            <ChefHat className="w-8 h-8 text-red-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-6">주방 관제 로그인</h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (pin === settings.adminPassword) {
                setIsAuthenticated(true);
              } else {
                setPinError(true);
                setPin("");
              }
            }}
          >
            <div className="relative mb-6">
              <input
                type={showPin ? "text" : "password"}
                placeholder="비밀번호"
                value={pin}
                onChange={(e) => {
                  setPin(e.target.value);
                  setPinError(false);
                }}
                inputMode="numeric"
                pattern="[0-9]*"
                className={`w-full px-4 py-4 rounded-2xl bg-slate-800 border text-center tracking-[0.3em] text-white ${pinError ? "border-red-500 focus:ring-red-500" : "border-slate-700 focus:border-red-500 focus:ring-red-500"
                  } outline-none focus:ring-2 transition-all font-mono`}
                autoFocus
              />
              <button
                type="button"
                onClick={() => setShowPin(!showPin)}
                className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
              >
                {showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
            {pinError && <p className="text-red-500 text-sm mb-4 font-bold">비밀번호가 틀렸습니다.</p>}
            <button
              type="submit"
              className="w-full bg-red-600 hover:bg-red-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-red-900/40"
            >
              로그인
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col max-w-lg mx-auto shadow-2xl relative overflow-hidden">
      {flash && (
        <div className="fixed inset-0 bg-white/20 z-[100] pointer-events-none" />
      )}

      {/* Header */}
      <header className="bg-slate-900 border-b border-slate-800 sticky top-0 z-20 shadow-md">
        <div className="p-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <div className="w-9 h-9 bg-red-600 rounded-xl flex items-center justify-center shadow-lg shadow-red-900/40 hover:opacity-80 transition-opacity cursor-pointer">
              <ChefHat className="w-5 h-5 text-white" />
            </div>
            <h1 className="text-white font-bold text-lg tracking-tight">주방 관제</h1>
          </div>

          <button
            onClick={() => setIsFilterOpen(!isFilterOpen)}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap ${selectedMenus.size > 0 ? "bg-red-600 text-white" : "bg-slate-800 text-slate-300"
              }`}
          >
            <Filter className="w-4 h-4" />
            {selectedMenus.size > 0 ? `${selectedMenus.size}개` : "필터"}
            <ChevronDown className={`w-3 h-3 transition-transform ${isFilterOpen ? "rotate-180" : ""}`} />
          </button>
        </div>

        {/* Filter Dropdown */}
        {isFilterOpen && (
          <div className="p-4 bg-slate-800 border-t border-slate-700 animate-in slide-in-from-top-2 duration-200">
            <p className="text-slate-400 text-[10px] font-bold mb-3 uppercase tracking-wider">담당 메뉴 선택</p>
            <div className="grid grid-cols-2 gap-2 max-h-48 overflow-y-auto pr-2">
              {menu.map(m => (
                <button
                  key={m.id}
                  onClick={() => toggleMenuFilter(m.id)}
                  className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-all ${selectedMenus.has(m.id)
                    ? "bg-red-500/20 border-red-500 text-white"
                    : "bg-slate-900 border-slate-700 text-slate-400 hover:border-slate-500"
                    }`}
                >
                  <div className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${selectedMenus.has(m.id) ? "bg-red-500" : "bg-slate-800 border border-slate-600"
                    }`}>
                    {selectedMenus.has(m.id) && <CheckCircle className="w-3 h-3 text-white" />}
                  </div>
                  <span className="font-bold text-xs truncate">{m.name}</span>
                </button>
              ))}
            </div>
            <div className="mt-3 flex justify-end gap-3 items-center">
              <button
                onClick={() => {
                  if (audioRef.current) {
                    audioRef.current.currentTime = 0;
                    audioRef.current.play().catch(e => alert("소리 재생 실패: 브라우저 설정에서 소리 권한을 허용해주세요."));
                  }
                }}
                className="text-xs text-orange-400 hover:text-orange-300 font-bold px-3 py-1.5 transition-colors"
              >
                알림음 테스트
              </button>
              <button
                onClick={() => setSelectedMenus(new Set())}
                className="text-xs text-slate-400 hover:text-white font-bold px-3 py-1.5 transition-colors"
              >
                전체 해제
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Order List */}
      <main className="flex-1 overflow-y-auto p-4 pb-48 space-y-4">
        {activeItems.length === 0 && doneItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-600 pt-20">
            <ChefHat className="w-16 h-16 mb-4 opacity-50" />
            <p className="font-bold text-lg">주문 내역이 없습니다</p>
          </div>
        ) : (
          <>
            {activeItems.map(({ order, item }) => (
              <ChefCard key={`active-${order.id}-${item.menuId}`} order={order} item={item} />
            ))}

            {doneItems.length > 0 && (
              <div className="py-8">
                <div className="flex items-center gap-4 mb-4">
                  <div className="h-px flex-1 bg-slate-800" />
                  <span className="text-[10px] font-bold text-slate-600 uppercase tracking-widest whitespace-nowrap">완료된 항목</span>
                  <div className="h-px flex-1 bg-slate-800" />
                </div>
                <div className="space-y-3">
                  {doneItems.map(({ order, item }) => (
                    <ChefCard key={`done-${order.id}-${item.menuId}`} order={order} item={item} isDone />
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>

      {/* Bottom Summary Stack */}
      {summary.length > 0 && (
        <div className="fixed bottom-0 w-full max-w-lg bg-slate-900/95 backdrop-blur-md border-t border-slate-800 p-4 pb-6 shadow-[0_-10px_40_rgba(0,0,0,0.5)] z-20">
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
            {summary.map(s => (
              <div key={s.name} className="flex-shrink-0 bg-slate-800 border border-slate-700 rounded-2xl p-3 flex flex-col items-center min-w-[70px]">
                <span className="text-slate-300 text-[10px] font-bold truncate w-full text-center mb-1">{s.name}</span>
                <span className="text-white font-bold text-xl">{s.count}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

function ChefCard({ order, item, isDone = false }: { order: any, item: any, isDone?: boolean }) {
  const { tickKitchenItem, tickAllKitchenItem, untickKitchenItem } = usePub();
  const elapsed = useElapsedSeconds(order.createdAt);
  const isUrgent = !isDone && elapsed > 600;

  return (
    <div className={`bg-slate-800 border-2 rounded-2xl p-3 shadow-lg relative overflow-hidden transition-all duration-300 ${isDone ? "opacity-40 grayscale border-slate-800" : isUrgent ? "border-red-500/50" : "border-slate-700"
      }`}>
      {!isDone && isUrgent && (
        <div className="absolute top-0 right-0 bg-red-500 text-white text-[8px] font-bold px-2 py-0.5 rounded-bl-lg uppercase tracking-widest">
          지연
        </div>
      )}

      <div className="flex justify-between items-start mb-2">
        <div>
          <p className="text-slate-400 text-[8px] font-bold uppercase tracking-widest mb-0.5">
            {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </p>
          <h2 className="text-xl font-bold text-white leading-none">테이블 {order.tableNo}</h2>
        </div>
        {!isDone && (
          <div className="text-right">
            <p className={`text-sm font-mono font-bold ${isUrgent ? "text-red-400" : "text-sky-400"}`}>
              {formatElapsed(elapsed)}
            </p>
          </div>
        )}
      </div>

      <div className={`flex items-center gap-2 bg-slate-900 rounded-xl p-2.5 mb-3 border border-slate-700/50 ${isDone ? "line-through text-slate-500" : ""}`}>
        <div className="flex-1 min-w-0">
          <p className={`font-bold text-lg truncate leading-tight ${isDone ? "text-slate-500" : "text-white"}`}>{item.name}</p>
        </div>
        <div className="text-right shrink-0">
          <div className="flex flex-col items-end">
            <p className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter mb-0.5">완료 / 총계</p>
            <p className={`text-2xl font-bold ${isDone ? "text-slate-600" : "text-yellow-400"}`}>
              {isDone ? item.quantity : (item.quantity - item.remainingQuantity)} / {item.quantity}
            </p>
          </div>
        </div>
      </div>

      <div className="flex gap-2">
        {!isDone ? (
          <div className="w-full space-y-2">
            <div className="flex gap-2 h-11">
              <button
                onClick={() => tickKitchenItem(order.id, item.menuId)}
                className="flex-[2] bg-green-600 hover:bg-green-500 text-white font-bold rounded-xl flex items-center justify-center transition-transform active:scale-95 shadow-lg shadow-green-900/40"
              >
                <span className="text-xs">1개 완료</span>
              </button>

              <button
                onClick={() => tickAllKitchenItem(order.id, item.menuId)}
                className="flex-[2] bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-xl flex items-center justify-center transition-transform active:scale-95 shadow-lg shadow-emerald-900/40"
              >
                <span className="text-xs">전체 완료</span>
              </button>

              {item.remainingQuantity < item.quantity && (
                <button
                  onClick={() => untickKitchenItem(order.id, item.menuId)}
                  className="flex-1 bg-slate-700 hover:bg-slate-600 text-white rounded-xl flex items-center justify-center transition-colors"
                  title="되돌리기"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-[10px] text-center text-slate-500 font-bold">서버에게 전달하고 눌러주세요!</p>
          </div>
        ) : (
          <button
            onClick={() => untickKitchenItem(order.id, item.menuId)}
            className="w-full bg-slate-700 hover:bg-amber-600/20 hover:text-amber-500 text-slate-400 py-2.5 rounded-xl flex items-center justify-center gap-2 transition-all border border-slate-600"
          >
            <RotateCcw className="w-4 h-4" />
            <span className="text-xs font-bold">1개 조리 취소 (복구)</span>
          </button>
        )}
      </div>
    </div>
  );
}
