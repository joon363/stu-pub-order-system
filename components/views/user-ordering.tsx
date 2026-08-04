"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import Link from "next/link";
import { usePub } from "@/lib/pub-context";
import { ShoppingCart, X, AlertCircle, Copy, CheckCircle, Languages, TrendingUp } from "lucide-react";
import { translations, Lang } from "@/lib/translations";
import { theme } from "@/lib/theme";

interface CartItem {
  menuId: string;
  quantity: number;
  name: string;
  englishName: string;
  flag: string;
  price: number;
}

export default function UserOrderingPage({ tableNo }: { tableNo: string }) {
  const { menu, settings, orders, placeOrder } = usePub();
  const [currentTableNo, setCurrentTableNo] = useState<number | null>(null);
  const [isTableValid, setIsTableValid] = useState<boolean | null>(null); // null=loading, true=valid, false=invalid
  const [cart, setCart] = useState<CartItem[]>([]);
  const [alert, setAlert] = useState<string | null>(null);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [orderLoading, setOrderLoading] = useState(false);
  const [isOrderSuccess, setIsOrderSuccess] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [lang, setLang] = useState<Lang>("ko");
  const [paymentStep, setPaymentStep] = useState<"none" | "card" | "cash" | "wrongName">("none");
  const [payNameInput, setPayNameInput] = useState("");

  // Resolve table number directly from route param
  useEffect(() => {
    const no = parseInt(tableNo, 10);
    if (!isNaN(no) && no > 0 && no <= settings.maxTableNo) {
      setCurrentTableNo(no);
      setIsTableValid(true);
    } else {
      setIsTableValid(false);
    }
  }, [tableNo, settings.maxTableNo]);

  const t = (key: keyof typeof translations.ko, params: Record<string, any> = {}) => {
    let text = translations[lang][key] || key;
    Object.entries(params).forEach(([k, v]) => {
      text = text.replace(`{${k}}`, String(v));
    });
    return text;
  };

  const tableOrders = currentTableNo ? orders.filter((o) => o.tableNo === currentTableNo) : [];
  const totalHistoryCount = tableOrders.length;

  const pendingCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    orders.forEach(o => {
      if (o.status === "active" || o.status === "pending") {
        o.items.forEach(i => {
          counts[i.menuId] = (counts[i.menuId] || 0) + i.remainingQuantity;
        });
      }
    });
    return counts;
  }, [orders]);

  const handleCopyAccount = () => {
    const text = `${settings.bankName} ${settings.accountNumber} ${settings.accountHolder}`;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(() => {
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
      });
    } else {
      const textArea = document.createElement("textarea");
      textArea.value = text;
      textArea.style.position = "fixed";
      textArea.style.left = "-9999px";
      textArea.style.top = "-9999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      try {
        document.execCommand('copy');
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
      } catch (err) {
        console.error('Fallback copy failed', err);
      }
      document.body.removeChild(textArea);
    }
  };

  const addToCart = (menuId: string) => {
    const item = menu.find((m) => m.id === menuId);
    if (!item || item.isSoldOut) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.menuId === menuId);
      if (existing) {
        return prev.map((c) =>
          c.menuId === menuId ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { menuId, quantity: 1, name: item.name, englishName: item.englishName!, flag: item.flag, price: item.currentPrice }];
    });
  };

  const removeFromCart = (menuId: string) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.menuId === menuId);
      if (!existing) return prev;
      if (existing.quantity <= 1) return prev.filter((c) => c.menuId !== menuId);
      return prev.map((c) =>
        c.menuId === menuId ? { ...c, quantity: c.quantity - 1 } : c
      );
    });
  };

  const handlePlaceOrder = () => {
    if (!settings.isOrderingEnabled) {
      setAlert(t("orderPaused"));
      return;
    }
    if (cart.length === 0) return;
    setPaymentStep("none");
    setIsPaymentOpen(true);
  };

  const confirmOrder = async () => {
    setIsConfirmOpen(true);
  };

  const executeOrder = async () => {
    setOrderLoading(true);
    const method = paymentStep === "cash" ? "cash" : "card";
    const cartItems = cart.map((c) => ({ menuId: c.menuId, quantity: c.quantity }));
    const actualPayName = paymentStep === "wrongName" ? payNameInput : null;

    if (!currentTableNo) return;
    const result = await placeOrder(currentTableNo, cartItems, method, actualPayName);

    if (result === "ok") {
      setIsOrderSuccess(true);
      setOrderLoading(false);
      setTimeout(() => {
        setCart([]);
        setIsPaymentOpen(false);
        setIsConfirmOpen(false);
        setIsOrderSuccess(false);
        setPaymentStep("none");
        setPayNameInput("");
      }, 1500);
    } else {
      setOrderLoading(false);
      setIsConfirmOpen(false);
      if (result === "disabled") {
        setAlert(t("orderPaused"));
        setIsPaymentOpen(false);
      } else if (result === "error") {
        setAlert("서버 오류로 주문이 처리되지 않았습니다. 다시 시도해주세요.");
        setIsPaymentOpen(false);
      } else {
        setAlert(t("stockError"));
        setIsPaymentOpen(false);
      }
    }
  };

  const totalItems = cart.reduce((sum, c) => sum + c.quantity, 0);
  const totalPrice = cart.reduce((sum, c) => {
    const menuItem = menu.find((m) => m.id === c.menuId);
    const price = menuItem?.currentPrice ?? c.price;
    const finalPrice = settings.isLastCallSale ? Math.floor(price * 0.8 / 10) * 10 : price;
    return sum + finalPrice * c.quantity;
  }, 0);

  return (
    <div className="min-h-screen bg-white flex flex-col items-center relative">
      {/* Background Image Layer */}
      <div
        className="fixed inset-0 pointer-events-none opacity-5 z-0"
        style={{
          backgroundImage: "url('/dots.png')",
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center",
        }}
      />
      <div className="w-full max-w-[400px] flex flex-col min-h-screen relative z-10">
        {isTableValid === null ? (
          <div className="flex-1 flex items-center justify-center bg-white">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-sky-500" />
          </div>
        ) : isTableValid === false ? (
          <div className="flex-1 flex flex-col items-center justify-center bg-white p-8 text-center">
            <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
            <h2 className="text-xl font-bold text-gray-900 mb-2">잘못된 접근입니다</h2>
            <p className="text-gray-500 text-sm">테이블 정보를 확인할 수 없습니다. QR코드를 다시 스캔해 주세요.</p>
          </div>
        ) : (
          <>
            {/* Header */}
            <header className="px-4 py-3 sticky top-0 z-40 overflow-hidden flex items-center justify-between relative shadow-lg" style={{ backgroundColor: theme.secondary }}>
              <div className="flex items-center justify-between w-full relative z-10">
                <div className="flex items-center gap-2">
                  <img
                    src="/40_logo_notext_trans.png"
                    className="h-8 w-auto object-contain"
                    alt="logo"
                  />
                  <h1 className="text-2xl font-bold text-white tracking-tighter uppercase">{t("table")} {currentTableNo}</h1>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setLang(lang === "ko" ? "en" : "ko")}
                    className="bg-white/20 hover:bg-white/30 text-white p-2 rounded-lg transition-colors"
                    title="Change Language"
                  >
                    <Languages className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => setIsHistoryOpen(true)}
                    className="bg-white/20 hover:bg-white/30 text-white text-[10px] font-bold px-3 py-2.5 rounded-lg shadow-sm transition-colors border border-white/10"
                  >
                    {t("orderHistory")} {totalHistoryCount}{t("orderCount")}
                  </button>
                  {!settings.isOrderingEnabled && (
                    <span className="bg-red-500 text-white text-[10px] px-2 py-1 rounded-full font-bold uppercase">{t("orderDisabled")}</span>
                  )}
                </div>
              </div>
            </header>

            {/* Alert & Sale Banner */}
            <div className="px-4 space-y-2 mt-3">
              {settings.isLastCallSale && (
                <div className="flex items-center gap-2 bg-green-600 text-white rounded-lg p-3 text-sm font-bold shadow-lg animate-pulse">
                  <TrendingUp className="w-4 h-4 shrink-0" />
                  <span>마감 세일 중! 모든 메뉴를 20% 할인된 가격에 주문 가능합니다.</span>
                </div>
              )}
              {alert && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 text-red-700 rounded-lg p-3 text-sm">
                  <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                  <span className="flex-1">{alert}</span>
                  <button onClick={() => setAlert(null)} className="shrink-0">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Menu List */}
            <div className="flex-1 px-4 pt-4 pb-80 space-y-1 overflow-y-auto">
              {[...menu].sort((a, b) => Number(a.id) - Number(b.id)).map((item) => {
                const isDisabled = item.isSoldOut || !settings.isOrderingEnabled;
                const pendingCount = pendingCounts[item.id] || 0;
                const threshold = item.overheatThreshold ?? 5;
                const isOverheated = item.overheatStatus === 'on' ||
                  (item.overheatStatus !== 'off' && pendingCount >= threshold);

                return (
                  <div
                    key={item.id}
                    className={`relative flex items-start gap-3 bg-white rounded-xl px-4 py-1 shadow-sm border transition-all overflow-hidden ${isDisabled ? "opacity-40" :
                        settings.isLastCallSale ? "border-green-500 border-2 shadow-green-500/10" :
                          isOverheated ? "border-orange-500 border-2 shadow-orange-500/20" :
                            "border-sky-100"
                      }`}
                  >
                    {isOverheated && !isDisabled && (
                      <div className="absolute inset-0 bg-orange-50/60 flex items-center justify-center z-10 pointer-events-none">
                        <div className="flex flex-col items-center transform -translate-y-0.5">
                          <AlertCircle className="w-8 h-8 text-orange-500 drop-shadow-md mb-1" fill="#FEF08A" />
                          <span className="text-orange-700 font-bold text-[11px] bg-white/95 px-2.5 py-1 rounded-md shadow-sm border border-orange-200">
                            주문이 밀려 조리가 오래 걸릴 수 있습니다
                          </span>
                        </div>
                      </div>
                    )}
                    <span className="text-2xl shrink-0 mt-0.5 relative z-0">{item.flag}</span>
                    <div className="flex-1 flex flex-col relative z-0">
                      <div className="flex items-center justify-between w-full py-1">
                        <div>
                          <p className={`font-bold text-sm ${isDisabled ? "text-gray-400" : "text-gray-800"}`}>
                            {lang === "en" ? item.englishName : item.name}
                          </p>
                          {item.isSoldOut && (
                            <span className="text-[10px] text-red-500 font-bold uppercase tracking-tighter">{t("soldOut")}</span>
                          )}
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            {settings.isLastCallSale && (
                              <p className="text-[10px] text-gray-400 line-through leading-none mb-1">₩{item.currentPrice.toLocaleString()}</p>
                            )}
                            <span className={`font-bold text-base ${isDisabled ? "text-gray-400" : settings.isLastCallSale ? "text-green-600" : "text-gray-900"}`}>
                              ₩{(settings.isLastCallSale ? Math.floor(item.currentPrice * 0.8 / 10) * 10 : item.currentPrice).toLocaleString()}
                            </span>
                          </div>
                          {!isDisabled && (
                            <button
                              onClick={() => addToCart(item.id)}
                              className="w-9 h-9 rounded-xl text-white flex items-center justify-center font-bold text-xl hover:opacity-90 transition-all active:scale-90 relative z-20"
                              style={{ backgroundColor: theme.secondary }}
                            >
                              +
                            </button>
                          )}
                        </div>
                      </div>
                      {item.description && (
                        <p className="text-[11px] text-gray-500 leading-relaxed border-t border-gray-50 pt-1 pb-1">
                          {lang === "en" && item.englishDescription ? item.englishDescription : item.description}
                        </p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Cart sticky bottom */}
            {cart.length > 0 && (
              <div className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-[400px] bg-white/95 backdrop-blur-md border-t border-gray-100 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] rounded-t-[2.5rem] z-20 px-6 pt-5 pb-8">
                <div className="flex items-center gap-2 mb-4">
                  <ShoppingCart className="w-5 h-5" style={{ color: theme.secondary }} />
                  <span className="text-gray-900 font-bold text-sm uppercase tracking-tight">{t("cart")}</span>
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto mb-3">
                  {cart.map((c) => (
                    <div key={c.menuId} className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-sm text-sky-800">
                        <span className="font-medium">{lang === "en" ? c.englishName : c.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => removeFromCart(c.menuId)}
                          className="w-6 h-6 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-base hover:bg-sky-200"
                        >
                          -
                        </button>
                        <span className="w-5 text-center font-bold text-sky-900 text-sm">{c.quantity}</span>
                        <button
                          onClick={() => addToCart(c.menuId)}
                          className="w-6 h-6 rounded-full bg-sky-100 text-sky-700 flex items-center justify-center font-bold text-base hover:bg-sky-200"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between mt-2">
                  <div className="text-gray-600 text-sm">
                    <span className="font-bold">{t("total", { count: totalItems })} {totalItems} {t("items")}</span>
                    <span className="mx-2 text-gray-300">|</span>
                    <span className="font-bold text-gray-900 text-lg">₩{totalPrice.toLocaleString()}</span>
                  </div>
                  <button
                    onClick={handlePlaceOrder}
                    disabled={!settings.isOrderingEnabled}
                    className="px-6 py-3 rounded-2xl font-bold text-sm text-white transition-all active:scale-95 shadow-lg shadow-blue-900/10"
                    style={{ backgroundColor: theme.secondary }}
                  >
                    {t("placeOrder")}
                  </button>
                </div>
              </div>
            )}

            {/* Payment Modal */}
            {isPaymentOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
                <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setIsPaymentOpen(false)} />
                <div className="relative bg-white w-full max-w-[360px] rounded-[3rem] overflow-hidden shadow-2xl animate-in fade-in zoom-in duration-300 border border-white/20 my-auto">
                  <div
                    className="px-6 py-3 text-center text-white relative"
                    style={{ backgroundColor: theme.secondary, backgroundBlendMode: "overlay" }}
                  >
                    <p className="text-white/80 text-[14px] font-bold uppercase tracking-widest mb-1">{t("paymentAmount")}</p>
                    <h2 className="text-4xl font-bold tracking-tighter">₩{totalPrice.toLocaleString()}</h2>
                  </div>
                  <div className="px-8 py-4 space-y-4">
                    <div className="bg-gray-50 border border-gray-100 rounded-2xl p-3 flex items-center justify-between">
                      <div className="text-left">
                        <p className="text-gray-900 font-bold text-sm">{settings.bankName} {settings.accountNumber}</p>
                        <p className="text-gray-500 text-xs">{t("accountHolder")}: {settings.accountHolder}</p>
                      </div>
                      <button onClick={handleCopyAccount} className="p-2 bg-white rounded-xl border border-gray-100 shadow-sm active:scale-90 transition-transform">
                        {isCopied ? <CheckCircle className="w-5 h-5 text-green-500" /> : <Copy className="w-5 h-5" style={{ color: theme.secondary }} />}
                      </button>
                    </div>

                    <p className="text-red-500 text-sm text-center font-bold">
                      {t("senderNameInstruction", { tableNo: currentTableNo })}
                    </p>

                    <div className="flex gap-2">
                      <button onClick={() => window.location.href = `supertoss://send?bank=${settings.tossBankCode}&accountNo=${settings.accountNumber}&amount=${totalPrice}`} className="flex-1 bg-[#0065FF] h-10 rounded-xl relative overflow-hidden">
                        <img src="/toss.png" className="w-full h-full object-contain" alt="toss" />
                      </button>
                      {/* Note: 원래는 활성화해서 카카오페이 딥링크를 만들어 놓았으나, 모임통장은 qr을 못만드는 이슈로 인해 비활성화하고 토스만 사용하게 함. 그래도 상관 없다! */}
                      {/* <button onClick={() => {
                        const hexAmount = (totalPrice * 524288).toString(16);
                        window.location.href = `kakaotalk://kakaopay/money/to/qr?qr_code=${settings.kakaoUid}${hexAmount}`;
                      }} className="flex-1 bg-[#FFEB00] h-10 rounded-xl relative overflow-hidden">
                         <img src="/kakao.png" className="w-full h-full object-contain" alt="kakao" />
                      </button> */}
                    </div>

                    <div className="space-y-2">
                      {[
                        { id: "none", label: t("pendingPayment") },
                        { id: "card", label: t("transferComplete", { tableNo: currentTableNo }) },
                        { id: "wrongName", label: t("transferCompleteButWrongName") },
                        { id: "cash", label: t("payWithCash") },
                      ].map((step) => (
                        <div key={step.id}>
                          <label className="flex items-center gap-3 p-3 rounded-xl border border-gray-50 hover:bg-gray-50 cursor-pointer transition-colors">
                            <input
                              type="radio"
                              name="paymentStep"
                              checked={paymentStep === step.id}
                              onChange={() => setPaymentStep(step.id as any)}
                              className="w-4 h-4"
                            />
                            <span className="text-sm font-bold text-gray-700">{step.label}</span>
                          </label>
                          {step.id === "wrongName" && paymentStep === "wrongName" && (
                            <input
                              type="text"
                              value={payNameInput}
                              onChange={(e) => setPayNameInput(e.target.value)}
                              placeholder={t("wrongNamePlaceholder")}
                              className="mt-2 w-full px-4 py-2 rounded-xl border border-gray-200 text-sm outline-none focus:ring-1"
                              style={{ borderColor: theme.secondary }}
                              autoFocus
                            />
                          )}
                        </div>
                      ))}
                    </div>

                    <div>
                      <button
                        onClick={() => paymentStep !== "none" && confirmOrder()}
                        disabled={paymentStep === "none" || (paymentStep === "wrongName" && !payNameInput.trim())}
                        className={`w-full relative overflow-hidden group transition-all ${paymentStep === "none" || (paymentStep === "wrongName" && !payNameInput.trim()) ? "grayscale opacity-50 cursor-not-allowed" : "active:scale-[0.98]"}`}
                      >
                        <img src="/order.png" className="w-full h-auto block" alt="confirm" />
                        <div className="absolute inset-0 flex items-center justify-center">
                          <span className="text-black font-black text-base uppercase tracking-tighter">
                            {t("placeOrder")}
                          </span>
                        </div>
                      </button>
                      <button onClick={() => setIsPaymentOpen(false)} className="w-full py-2 mt-2 text-gray-400 font-bold text-xs">
                        {t("cancel")}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* History Sidebar */}
            {isHistoryOpen && (
              <div className="fixed inset-0 z-50">
                <div className="absolute inset-0 bg-black/40" onClick={() => setIsHistoryOpen(false)} />
                <div className="absolute top-0 right-0 h-full w-[85%] max-w-[340px] bg-white shadow-2xl animate-in slide-in-from-right duration-300 flex flex-col">
                  <header className="border-b border-gray-100 px-6 py-6 flex items-center justify-between">
                    <h2 className="text-gray-900 font-bold text-xl uppercase">{t("historyTitle")}</h2>
                    <button onClick={() => setIsHistoryOpen(false)} className="p-2 hover:bg-gray-50 rounded-full">
                      <X className="w-6 h-6 text-gray-400" />
                    </button>
                  </header>
                  <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {tableOrders.length === 0 ? (
                      <div className="h-60 flex flex-col items-center justify-center text-gray-300 text-center">
                        <AlertCircle className="w-12 h-12 mb-4 opacity-20" />
                        <p className="text-sm font-bold">{t("noHistory")}</p>
                      </div>
                    ) : (
                      [...tableOrders].reverse().map((order) => (
                        <div key={order.id} className="bg-white rounded-2xl p-4 shadow-sm border border-sky-100">
                          <div className="flex items-center justify-between mb-2 pb-2 border-b border-sky-50">
                            <span className="text-[10px] font-bold text-sky-300 uppercase">
                              {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            <span className={`text-[10px] font-bold px-3 py-1 rounded-full text-white ${order.status === 'active' ? 'bg-orange-500' : 'bg-green-500'}`}>
                              {order.status === 'active' ? t("preparing") : t("served")}
                            </span>
                          </div>
                          <div className="space-y-1">
                            {order.items.map((item, idx) => (
                              <div key={idx} className="flex items-center justify-between text-sm">
                                <span className="text-sky-900">{lang === "en" ? item.englishName : item.name}</span>
                                <span className="text-sky-400 font-bold">×{item.quantity}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Final Confirm Modal */}
            {isConfirmOpen && (
              <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                <div className="fixed inset-0 bg-black/60 backdrop-blur-md" onClick={() => !orderLoading && !isOrderSuccess && setIsConfirmOpen(false)} />
                <div className="relative bg-white w-full max-w-[320px] rounded-[2.5rem] p-8 shadow-2xl text-center">
                  {isOrderSuccess ? (
                    <div className="flex flex-col items-center py-4 animate-in zoom-in duration-500">
                      <CheckCircle className="w-16 h-16 text-green-500 mb-4" />
                      <h3 className="text-xl font-bold text-gray-900">{t("orderedSuccess")}</h3>
                    </div>
                  ) : (
                    <>
                      <h3 className="text-xl font-bold text-gray-900 mb-6 whitespace-pre-line leading-snug">{t("confirmOrderTitle")}</h3>
                      <div className="space-y-3">
                        <button onClick={executeOrder} disabled={orderLoading} className="w-full bg-[#82AFFF] text-white py-4 rounded-2xl font-bold active:scale-95 disabled:opacity-50">
                          {orderLoading ? "..." : t("submitOrder")}
                        </button>
                        <button onClick={() => setIsConfirmOpen(false)} disabled={orderLoading} className="w-full bg-gray-50 text-gray-400 py-4 rounded-2xl font-bold active:scale-95">
                          {t("backToPayment")}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
