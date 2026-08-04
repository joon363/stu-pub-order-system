"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePub, Order } from "@/lib/pub-context";
import {
  Home,
  Archive,
  CheckCircle,
  RotateCcw,
  ClipboardList,
  Eye,
  EyeOff,
  Settings,
  BarChart2
} from "lucide-react";
import AdminPage from "@/components/views/admin";
import DataPage from "@/components/views/data";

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

function headerColor(elapsedSecs: number) {
  const MAX_SECS = 20 * 60;
  const ratio = Math.min(elapsedSecs / MAX_SECS, 1);
  const hue = 120 - ratio * 120;
  const sat = 70;
  const light = 35;
  return `hsl(${hue}, ${sat}%, ${light}%)`;
}

function OrderCard({ order }: { order: Order }) {
  const { menu, tickKitchenItem, untickKitchenItem, completeOrder, togglePayment } = usePub();
  const elapsed = useElapsedSeconds(order.createdAt);
  const bgColor = headerColor(elapsed);

  const doneItems = order.items.filter((i) => i.remainingQuantity === 0);
  const activeItems = order.items.filter((i) => i.remainingQuantity > 0);
  const sortedItems = [...activeItems, ...doneItems];

  const allItemsDone = order.items.every(i => i.remainingQuantity === 0);

  const totalPrice = order.items.reduce((sum, item) => {
    const price = item.price || (menu.find(m => m.id === item.menuId)?.currentPrice ?? 0);
    return sum + price * item.quantity;
  }, 0);

  const isPending = order.status === "pending";

  return (
    <div className={`bg-gray-800 rounded-xl overflow-hidden flex flex-col shadow-lg border h-full min-h-[320px] transition-all duration-300 ${isPending ? "grayscale bg-gray-900 border-gray-800 opacity-60" : "border-gray-700"}`}>
      <div
        className="px-3 py-2 flex items-center justify-between"
        style={{ backgroundColor: bgColor }}
      >
        <div className="flex items-center gap-2">
          <span className="text-white font-bold text-sm">테이블 {order.tableNo}</span>
          {order.isPaid && (
            <span className="bg-green-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-tighter">Paid</span>
          )}
        </div>
        <span className="text-white text-xs font-mono">{formatElapsed(elapsed)}</span>
      </div>
      <div className="flex-1 p-2 space-y-1 overflow-y-auto min-h-0">
        {sortedItems.map((item) => {
          const done = item.remainingQuantity === 0;
          const canUndo = item.remainingQuantity < item.quantity;
          return (
            <div
              key={item.menuId}
              className={`flex items-center justify-between rounded-lg px-2 py-1.5 transition-colors ${done ? "opacity-40" : "bg-gray-700"
                }`}
            >
              <div className="flex items-center gap-1.5 flex-1 min-w-0">
                <span
                  className={`text-xs font-medium truncate ${done ? "line-through text-gray-500" : "text-gray-100"
                    }`}
                >
                  {item.name}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <span className={`text-xs font-bold w-5 text-center ${done ? "text-gray-500" : "text-yellow-300"}`}>
                  ×{item.remainingQuantity}
                </span>
                <div className="flex gap-1">
                  {canUndo && (
                    <button
                      onClick={() => !isPending && untickKitchenItem(order.id, item.menuId)}
                      disabled={isPending}
                      className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors ${isPending ? "bg-gray-600 cursor-not-allowed" : "bg-orange-600 hover:bg-orange-500"}`}
                      title="되돌리기"
                    >
                      <RotateCcw className="w-3 h-3 text-white" />
                    </button>
                  )}
                  {!done && (
                    <button
                      onClick={() => !isPending && tickKitchenItem(order.id, item.menuId)}
                      disabled={isPending}
                      className={`w-6 h-6 rounded-md flex items-center justify-center transition-colors ${isPending ? "bg-gray-600 cursor-not-allowed" : "bg-green-600 hover:bg-green-500"}`}
                      title="완료"
                    >
                      <CheckCircle className="w-3.5 h-3.5 text-white" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {order.payName && (
        <div className="bg-orange-700 text-white text-[10px] font-medium py-1.5 text-center rounded-lg mx-2 my-1">
          예금주명: {order.payName} 확인하세요
        </div>
      )}
      {order.paymentMethod === "cash" && (
        <div className="bg-orange-700 text-white text-[10px] font-medium py-1.5 text-center rounded-lg mx-2 my-1">
          현금결제를 요청한 손님입니다.
        </div>
      )}
      <div className="p-2 border-t border-gray-700 bg-gray-900/50">
        <div className="flex items-center justify-between px-1">
          <span className="text-white text-[10px] font-bold uppercase tracking-wider">₩{totalPrice.toLocaleString()}</span>
          <button
            onClick={() => togglePayment(order.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-md ${order.isPaid ? "bg-green-600 text-white shadow-green-900/20" : "bg-gray-700 text-gray-300 hover:bg-gray-600"
              }`}
          >
            {order.isPaid ? "입금 확인됨 (취소)" : "입금 확인 대기중 (클릭)"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ArchiveCard({ order }: { order: Order }) {
  const { restoreOrder } = usePub();
  const prepTime = order.prepTimeSecs != null ? formatElapsed(order.prepTimeSecs) : "—";

  return (
    <div className="bg-gray-800 rounded-xl overflow-hidden flex flex-col shadow border border-gray-700">
      <div className="px-3 py-2 bg-gray-600 flex items-center justify-between">
        <span className="text-white font-bold text-sm">테이블 {order.tableNo}</span>
        <span className="text-gray-300 text-xs">소요: {prepTime}</span>
      </div>
      <div className="p-2 space-y-1 flex-1">
        {order.items.map((item) => (
          <div key={item.menuId} className="flex items-center gap-2 text-gray-400 text-xs">
            <span>{item.flag}</span>
            <span className="line-through">{item.name} ×{item.quantity}</span>
          </div>
        ))}
      </div>
      <div className="px-2 pb-2">
        <button
          onClick={() => restoreOrder(order.id)}
          className="w-full flex items-center justify-center gap-1.5 bg-yellow-600 hover:bg-yellow-500 text-white text-xs font-semibold py-1.5 rounded-lg transition-colors"
        >
          <RotateCcw className="w-3 h-3" />
          복원
        </button>
      </div>
    </div>
  );
}

export default function KDSPage() {
  const { orders, settings, menu } = usePub();
  const [view, setView] = useState<"active" | "archive" | "admin" | "data">("active");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [flash, setFlash] = useState(false);
  const lastMaxTime = useRef<number>(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const allActiveOrders = orders.filter((o) => o.status === "active" || o.status === "pending");

  useEffect(() => {
    // Initialize audio
    audioRef.current = new Audio("/bell.mp3");
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    const currentMaxTime = allActiveOrders.reduce((max, order) => Math.max(max, order.createdAt), 0);

    if (lastMaxTime.current > 0 && currentMaxTime > lastMaxTime.current) {
      // New order received
      setFlash(true);
      audioRef.current?.play().catch(() => { });
      setTimeout(() => setFlash(false), 500);
    }
    lastMaxTime.current = currentMaxTime;
  }, [allActiveOrders, isAuthenticated]);

  const activeOrdersDisplay = allActiveOrders.slice(0, 12);
  const archivedOrders = orders.filter((o) => o.status === "completed").reverse();

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl p-8 w-full max-w-sm text-center">
          <div className="w-16 h-16 bg-orange-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-orange-500/20">
            <ClipboardList className="w-8 h-8 text-orange-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-6">주문 관제 로그인</h1>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (pin === settings.adminPassword && settings.adminPassword !== "0000") {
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
                className={`w-full px-4 py-4 rounded-2xl bg-slate-800 border text-center tracking-[0.3em] text-white ${pinError ? "border-red-500 focus:ring-red-500" : "border-slate-700 focus:border-blue-500 focus:ring-blue-500"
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
              className="w-full bg-orange-600 hover:bg-orange-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-orange-900/40"
            >
              로그인
            </button>
          </form>
        </div>
      </div>
    );
  }

  const summaryList = menu.map((m) => {
    const pendingCount = allActiveOrders.reduce((sum, order) => {
      const item = order.items.find((i) => i.menuId === m.id);
      return sum + (item?.remainingQuantity || 0);
    }, 0);
    return {
      id: m.id,
      name: m.name,
      flag: m.flag,
      count: pendingCount,
      accumulated: m.initialStock - m.remainingStock,
      stock: m.remainingStock,
      initial: m.initialStock,
      isSoldOut: m.isSoldOut || m.remainingStock <= 0
    };
  }).slice(0, 10);

  return (
    <div className="h-screen bg-gray-900 flex overflow-hidden relative">
      {flash && (
        <div className="fixed inset-0 bg-white/20 z-[100] pointer-events-none transition-opacity duration-200" />
      )}
      {/* Sidebar */}
      <aside className="w-16 bg-gray-950 flex flex-col items-center py-4 gap-4 border-r border-gray-800 shrink-0">
        <div className="w-8 h-8 bg-orange-600 rounded-lg flex items-center justify-center mb-4 shadow-lg shadow-orange-900/20 hover:opacity-80 transition-opacity cursor-pointer">
          <span className="text-white text-[10px] font-bold">KDS</span>
        </div>
        <button
          onClick={() => setView("active")}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${view === "active" ? "bg-orange-600 text-white shadow-lg shadow-orange-900/40 scale-105" : "text-gray-500 hover:bg-gray-800 hover:text-gray-300"
            }`}
          title="진행중인 주문"
        >
          <Home className="w-5 h-5" />
        </button>
        <button
          onClick={() => setView("archive")}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${view === "archive" ? "bg-orange-600 text-white shadow-lg shadow-orange-900/40 scale-105" : "text-gray-500 hover:bg-gray-800 hover:text-gray-300"
            }`}
          title="완료된 주문"
        >
          <Archive className="w-5 h-5" />
        </button>
        <button
          onClick={() => setView("data")}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${view === "data" ? "bg-orange-600 text-white shadow-lg shadow-orange-900/40 scale-105" : "text-gray-500 hover:bg-gray-800 hover:text-gray-300"
            }`}
          title="데이터 분석"
        >
          <BarChart2 className="w-5 h-5" />
        </button>
        <button
          onClick={() => setView("admin")}
          className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all ${view === "admin" ? "bg-orange-600 text-white shadow-lg shadow-orange-900/40 scale-105" : "text-gray-500 hover:bg-gray-800 hover:text-gray-300"
            }`}
          title="관리자 설정"
        >
          <Settings className="w-5 h-5" />
        </button>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {view === "admin" ? (
          <div className="flex-1 overflow-auto bg-gray-950">
            <AdminPage skipAuth={true} />
          </div>
        ) : view === "data" ? (
          <DataPage />
        ) : (
          <>
            {/* Main Orders Display */}
            <main className="flex-1 p-4 overflow-auto flex flex-col">
              {view === "active" ? (
                <>
                  <div className="flex items-center justify-between mb-4 shrink-0">
                    <div className="flex items-center gap-3">
                      <h1 className="text-white font-bold text-xl tracking-tight">진행중인 주문</h1>
                      <span className="bg-gray-800 text-orange-500 text-xs font-bold px-3 py-1 rounded-full border border-gray-700">
                        {allActiveOrders.length}건
                      </span>
                    </div>
                  </div>
                  {activeOrdersDisplay.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-gray-700">
                      <div className="w-16 h-16 bg-gray-800 rounded-2xl flex items-center justify-center mb-4">
                        <CheckCircle className="w-8 h-8" />
                      </div>
                      <p className="font-bold text-lg">진행중인 주문이 없습니다</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-5 gap-4 auto-rows-[minmax(320px,1fr)]">
                      {activeOrdersDisplay.map((order) => (
                        <OrderCard key={order.id} order={order} />
                      ))}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between mb-4 shrink-0">
                    <div className="flex items-center gap-3">
                      <h1 className="text-white font-bold text-xl tracking-tight">완료된 주문</h1>
                      <span className="bg-gray-800 text-gray-400 text-xs font-bold px-3 py-1 rounded-full border border-gray-700">
                        {archivedOrders.length}건
                      </span>
                    </div>
                  </div>
                  {archivedOrders.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center text-gray-700">
                      <div className="w-16 h-16 bg-gray-800 rounded-2xl flex items-center justify-center mb-4">
                        <Archive className="w-8 h-8" />
                      </div>
                      <p className="font-bold text-lg">아직 완료된 주문이 없습니다</p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-5 gap-4">
                      {archivedOrders.map((order) => (
                        <ArchiveCard key={order.id} order={order} />
                      ))}
                    </div>
                  )}
                </>
              )}
            </main>

            {/* Bottom Summary Panel (Only in Active View) */}
            {view === "active" && (
              <footer className="bg-gray-950 border-t border-gray-600 shrink-0 p-3 shadow-[0_-4px_20px_rgba(0,0,0,0.5)]">
                <div className="flex items-center justify-between mb-2 px-1">
                  <p className="text-[10px] text-gray-400 font-bold uppercase tracking-widest">
                    밀린 조리 수 / 누적 주문 수 / 남은 재고 수
                  </p>
                </div>
                <div className="grid grid-cols-5 grid-rows-2 gap-2 h-24">
                  {summaryList.map((s) => {
                    const stockRatio = s.initial > 0 ? s.stock / s.initial : 1;
                    const progressPercent = stockRatio * 100;

                    if (s.isSoldOut) {
                      return (
                        <div key={s.id} className="flex items-center justify-center bg-gray-800 border border-gray-700 rounded-xl px-3 py-1 shadow-sm overflow-hidden relative opacity-50 grayscale">
                          <div className="flex items-center gap-2 min-w-0 relative z-10">
                            <span className="text-lg shrink-0">{s.flag}</span>
                            <span className="text-gray-100 font-bold text-xs truncate">{s.name}</span>
                          </div>
                          <div className="absolute inset-0 flex items-center justify-center bg-black/40 z-20">
                            <span className="text-red-500 font-bold text-[10px] uppercase tracking-tighter shadow-sm bg-black/60 px-2 py-0.5 rounded">SOLD OUT</span>
                          </div>
                        </div>
                      );
                    }

                    return (
                      <div key={s.id} className="flex items-center justify-between bg-gray-900 border border-gray-800 rounded-xl px-3 py-1 shadow-sm overflow-hidden relative">
                        {/* Progress Bar Background */}
                        <div
                          className="absolute inset-0 bg-white/[0.07] pointer-events-none transition-all duration-700 ease-out"
                          style={{ width: `${progressPercent}%` }}
                        />

                        <div className="flex items-center gap-2 min-w-0 relative z-10">
                          <span className="text-lg shrink-0">{s.flag}</span>
                          <span className="text-gray-100 font-bold text-xs truncate">{s.name}</span>
                        </div>
                        <span className="font-bold text-xs shrink-0 whitespace-nowrap ml-2 text-gray-400 relative z-10">
                          {s.count} / {s.accumulated} / {s.stock}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </footer>
            )}
          </>
        )}
      </div>
    </div>
  );
}
