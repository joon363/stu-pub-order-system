"use client";

import { useState } from "react";
import Link from "next/link";
import { usePub, MenuItem } from "@/lib/pub-context";
import { Settings, Edit2, Check, X, Eye, EyeOff, Key, TrendingUp, DollarSign } from "lucide-react";

function Toggle({
  checked,
  onChange,
  label,
  color = "blue",
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  color?: "blue" | "green" | "orange";
}) {
  const colors = {
    blue: "bg-blue-600",
    green: "bg-green-600",
    orange: "bg-orange-600",
  };
  return (
    <button
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${checked ? colors[color] : "bg-gray-800"
        }`}
      role="switch"
      aria-checked={checked}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${checked ? "translate-x-6" : "translate-x-1"
          }`}
      />
    </button>
  );
}

type EditableField = "currentPrice" | "initialStock" | "remainingStock";

function EditableCell({
  value,
  onSave,
  type = "number"
}: {
  value: any;
  onSave: (val: any) => void;
  type?: "number" | "text"
}) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(String(value));

  if (!editing) {
    return (
      <button
        onClick={() => {
          setVal(String(value));
          setEditing(true);
        }}
        className="hover:bg-gray-800 px-1 py-0.5 rounded transition-colors text-left w-full min-h-[1.5em] text-gray-100"
      >
        {value === "" || value === null ? <span className="text-gray-700 italic">비어있음</span> : value}
      </button>
    );
  }

  return (
    <div className="flex items-center gap-1">
      <input
        type={type}
        value={val}
        onChange={(e) => setVal(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            if (type === "number") {
              const n = parseInt(val, 10);
              if (!isNaN(n)) onSave(n);
            } else {
              onSave(val);
            }
            setEditing(false);
          }
          if (e.key === "Escape") setEditing(false);
        }}
        className="w-full bg-gray-800 border border-orange-500/50 rounded px-1.5 py-0.5 text-sm text-white outline-none focus:ring-1 focus:ring-orange-500"
        autoFocus
      />
      <button
        onClick={() => {
          if (type === "number") {
            const n = parseInt(val, 10);
            if (!isNaN(n)) onSave(n);
          } else {
            onSave(val);
          }
          setEditing(false);
        }}
        className="text-green-600 hover:text-green-700 shrink-0"
      >
        <Check className="w-4 h-4" />
      </button>
      <button onClick={() => setEditing(false)} className="text-red-500 hover:text-red-600 shrink-0">
        <X className="w-4 h-4" />
      </button>
    </div>
  );
}

export default function AdminPage({ skipAuth = false }: { skipAuth?: boolean }) {
  const { menu, settings, orders, updateSettings, updateMenuItem } = usePub();
  const [maxTableInput, setMaxTableInput] = useState(String(settings.maxTableNo));

  const activeOrdersCount = orders.filter((o) => o.status === "active").length;
  const completedOrders = orders.filter((o) => o.status === "completed");

  const totalRevenue = completedOrders.reduce((sum, order) => {
    return sum + order.items.reduce((iSum, item) => {
      const price = item.price ?? (menu.find(m => m.id === item.menuId)?.currentPrice ?? 0);
      return iSum + price * item.quantity;
    }, 0);
  }, 0);

  const [isAuthenticated, setIsAuthenticated] = useState(skipAuth);
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState(false);
  const [showPin, setShowPin] = useState(false);

  // Password Change State
  const [isChangingPass, setIsChangingPass] = useState(false);
  const [passForm, setPassForm] = useState({ current: "", new: "", confirm: "" });
  const [passError, setPassError] = useState("");

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4">
        <div className="bg-slate-900 rounded-3xl border border-slate-800 shadow-2xl p-8 w-full max-w-sm text-center">
          <div className="w-16 h-16 bg-blue-500/10 rounded-2xl flex items-center justify-center mx-auto mb-6 border border-blue-500/20">
            <Settings className="w-8 h-8 text-blue-400" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-6">관리자 로그인</h1>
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
              className="w-full bg-blue-600 hover:bg-blue-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-blue-900/40"
            >
              로그인
            </button>
          </form>
        </div>
      </div>
    );
  }

  const handlePasswordChange = async () => {
    if (passForm.current !== settings.adminPassword) {
      setPassError("현재 비밀번호가 일치하지 않습니다.");
      return;
    }
    if (passForm.new.length < 4) {
      setPassError("비밀번호는 4자 이상이어야 합니다.");
      return;
    }
    if (passForm.new !== passForm.confirm) {
      setPassError("새 비밀번호 확인이 일치하지 않습니다.");
      return;
    }

    await updateSettings({ adminPassword: passForm.new });
    setIsChangingPass(false);
    setPassForm({ current: "", new: "", confirm: "" });
    setPassError("");
    alert("비밀번호가 변경되었습니다.");
  };

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      {/* Header */}
      <header className="bg-gray-950 border-b border-gray-800 px-6 py-4 sticky top-0 z-10 shadow-lg">
        <div className="flex items-center gap-3">
          <Link href="/kds" className="hover:opacity-70 transition-opacity cursor-pointer flex items-center gap-3">
            <Settings className="w-5 h-5 text-orange-500" />
            <h1 className="text-white font-bold text-lg">관리자 설정</h1>
          </Link>

          <button
            onClick={() => setIsChangingPass(true)}
            className="ml-auto flex items-center gap-2 bg-gray-900 hover:bg-gray-800 text-gray-400 px-4 py-2 rounded-xl text-sm font-bold transition-all border border-gray-800"
          >
            <Key className="w-4 h-4" />
            관리자 비밀번호 변경
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-6 space-y-6">
        {/* Stats row */}
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: "진행중인 주문", value: activeOrdersCount, color: "text-orange-500 bg-orange-500/20 border-orange-500/40", icon: TrendingUp },
            { label: "완료된 주문", value: completedOrders.length, color: "text-green-500 bg-green-500/20 border-green-500/40", icon: Check },
            { label: "총 매출", value: `₩${totalRevenue.toLocaleString()}`, color: "text-blue-500 bg-blue-500/20 border-blue-500/40", icon: DollarSign },
          ].map((s) => (
            <div key={s.label} className={`rounded-2xl border p-5 ${s.color} relative overflow-hidden group shadow-lg shadow-black/40 transition-all hover:scale-[1.02]`}>
              <div className="relative z-10">
                <p className="text-[10px] font-bold uppercase tracking-widest opacity-70 mb-1">{s.label}</p>
                <p className="text-3xl font-bold">{s.value}</p>
              </div>
              <s.icon className="absolute -right-4 -bottom-4 w-24 h-24 opacity-[0.1] group-hover:scale-110 transition-transform" />
            </div>
          ))}
        </div>

        {/* Global Controls */}
        <div className="bg-gray-900 rounded-2xl border border-gray-800 p-6 shadow-xl">
          <h2 className="font-bold text-white text-lg mb-6 uppercase tracking-tight">전역 설정</h2>
          <div className="grid grid-cols-3 gap-4">
            <div className="flex items-center justify-between p-5 bg-gray-950 rounded-3xl border border-gray-800">
              <div>
                <p className="font-bold text-white text-sm">주문 활성화</p>
                <p className="text-xs text-gray-500 mt-1">고객이 주문을 할 수 있도록 허용합니다.</p>
              </div>
              <Toggle
                checked={settings.isOrderingEnabled}
                onChange={(v) => updateSettings({ isOrderingEnabled: v })}
                color="orange"
              />
            </div>
            <div className="flex items-center justify-between p-5 bg-gray-950 rounded-3xl border border-gray-800">
              <div>
                <p className="font-bold text-white text-sm">최대 테이블 수</p>
                <p className="text-xs text-gray-500 mt-1">현재 설정: {settings.maxTableNo}개</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  value={maxTableInput}
                  onChange={(e) => setMaxTableInput(e.target.value)}
                  className="w-16 bg-gray-800 border border-gray-700 rounded-xl px-2 py-2 text-sm text-center text-white outline-none focus:ring-2 focus:ring-orange-500"
                  min={1}
                  max={100}
                />
                <button
                  onClick={() => {
                    const n = parseInt(maxTableInput, 10);
                    if (!isNaN(n) && n > 0) updateSettings({ maxTableNo: n });
                  }}
                  className="bg-orange-600 text-white text-xs px-4 py-2 rounded-xl font-bold hover:bg-orange-500 transition-all shadow-lg shadow-orange-900/20"
                >
                  변경
                </button>
              </div>
            </div>
            <div className="flex items-center justify-between p-5 bg-gray-950 rounded-3xl border border-gray-800">
              <div>
                <p className="font-bold text-white text-sm">마감 세일 (20% 할인)</p>
                <p className="text-xs text-gray-500 mt-1">모든 메뉴에 20% 할인을 적용합니다. (주문 페이지에 공지 표시)</p>
              </div>
              <Toggle
                checked={settings.isLastCallSale}
                onChange={(v) => updateSettings({ isLastCallSale: v })}
                color="green"
              />
            </div>
          </div>
        </div>

        {/* Menu Management */}
        <div className="bg-gray-900 rounded-2xl border border-gray-800 shadow-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-800 flex items-center justify-between bg-gray-900/50">
            <div>
              <h2 className="font-bold text-white text-lg uppercase tracking-tight">메뉴 및 재고 관리</h2>
              <p className="text-xs text-gray-500 mt-1">값을 클릭하여 바로 수정할 수 있습니다.</p>
            </div>
            <button
              onClick={async () => {
                if (!confirm("모든 메뉴의 남은 재고를 초기 재고와 동일하게 초기화하시겠습니까? (품절 상태도 자동 해제됩니다)")) return;
                for (const item of menu) {
                  await updateMenuItem(item.id, {
                    remainingStock: item.initialStock,
                    isSoldOut: item.initialStock <= 0
                  });
                }
                alert("전체 재고가 초기화되었습니다.");
              }}
              className="bg-gray-800 hover:bg-gray-700 text-white text-xs px-4 py-2 rounded-xl font-bold transition-all border border-gray-700 shadow-sm"
            >
              전체 재고 초기화
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-950 border-b border-gray-800">
                <tr>
                  {["국기", "이름", "설명", "국가", "가격", "초기재고", "남은재고", "품절", "과열 임계값", "과열 설정"].map((h) => (
                    <th key={h} className="text-left px-6 py-4 text-gray-500 font-bold text-[10px] uppercase tracking-widest">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-800">
                {menu.map((item) => (
                  <tr
                    key={item.id}
                    className={`hover:bg-gray-850 transition-colors ${item.isSoldOut ? "opacity-40 bg-gray-950" : ""}`}
                  >
                    <td className="px-6 py-5 text-xl">{item.flag}</td>
                    <td className="px-6 py-5 font-bold text-white">
                      <EditableCell
                        value={item.name}
                        onSave={(v) => updateMenuItem(item.id, { name: v })}
                        type="text"
                      />
                    </td>
                    <td className="px-6 py-5 text-gray-500 text-xs italic">
                      <EditableCell
                        value={item.description}
                        onSave={(v) => updateMenuItem(item.id, { description: v })}
                        type="text"
                      />
                    </td>
                    <td className="px-6 py-5 text-gray-500">{item.countryCode}</td>
                    <td className="px-6 py-5 font-bold text-orange-500 whitespace-nowrap">
                      <EditableCell
                        value={item.currentPrice}
                        onSave={(v) => updateMenuItem(item.id, { currentPrice: v })}
                        type="number"
                      />
                    </td>
                    <td className="px-6 py-5 text-gray-500">
                      <EditableCell
                        value={item.initialStock}
                        onSave={(v) => updateMenuItem(item.id, { initialStock: v })}
                      />
                    </td>
                    <td className="px-6 py-5">
                      <div className={`inline-flex items-center px-3 py-1.5 rounded-xl font-bold ${item.remainingStock < 10 ? "bg-red-500/10 text-red-500 border border-red-500/20" : "bg-gray-800 text-gray-400 border border-gray-700"
                        }`}>
                        <EditableCell
                          value={item.remainingStock}
                          onSave={(v) => updateMenuItem(item.id, { remainingStock: v, isSoldOut: v <= 0 })}
                        />
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <Toggle
                        checked={item.isSoldOut}
                        onChange={(v) => updateMenuItem(item.id, { isSoldOut: v })}
                        color="orange"
                      />
                    </td>
                    <td className="px-6 py-5 text-gray-500">
                      <EditableCell
                        value={item.overheatThreshold ?? 5}
                        onSave={(v) => updateMenuItem(item.id, { overheatThreshold: v })}
                      />
                    </td>
                    <td className="px-6 py-5">
                      <select
                        value={item.overheatStatus || "auto"}
                        onChange={(e) => updateMenuItem(item.id, { overheatStatus: e.target.value as any })}
                        className="bg-gray-800 text-white text-xs px-2 py-1.5 rounded-lg border border-gray-700 outline-none focus:ring-1 focus:ring-orange-500"
                      >
                        <option value="auto">자동</option>
                        <option value="on">강제ON</option>
                        <option value="off">강제OFF</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Orders Table */}
        <div className="bg-gray-900 rounded-2xl border border-gray-800 shadow-xl overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-800 bg-gray-900/50">
            <h2 className="font-bold text-white text-lg uppercase tracking-tight">최근 주문 내역</h2>
          </div>
          {orders.length === 0 ? (
            <div className="py-12 text-center text-gray-400 text-sm">아직 주문이 없습니다.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-950 border-b border-gray-800">
                  <tr>
                    {["주문ID", "테이블", "상태", "주문 항목", "생성 시각"].map((h) => (
                      <th key={h} className="text-left px-6 py-4 text-gray-500 font-bold text-[10px] uppercase tracking-widest">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-800">
                  {[...orders].reverse().slice(0, 50).map((order) => (
                    <tr key={order.id} className="hover:bg-gray-850">
                      <td className="px-6 py-5 font-mono text-[10px] text-gray-500">#{order.id}</td>
                      <td className="px-6 py-5 font-bold text-white">테이블 {order.tableNo}</td>
                      <td className="px-6 py-5">
                        <span className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-tighter ${order.status === "active" ? "bg-orange-600 text-white shadow-lg shadow-orange-900/20" : "bg-green-600 text-white shadow-lg shadow-green-900/20"
                          }`}>
                          {order.status === "active" ? "준비중" : "완료"}
                        </span>
                      </td>
                      <td className="px-6 py-5 text-gray-400 text-xs">
                        {order.items.map((i) => `${i.flag} ${i.name} ×${i.quantity}`).join(", ")}
                      </td>
                      <td className="px-6 py-5 text-gray-500 text-[10px] font-mono">
                        {new Date(order.createdAt).toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <PasswordChangeModal
        isOpen={isChangingPass}
        onClose={() => {
          setIsChangingPass(false);
          setPassError("");
          setPassForm({ current: "", new: "", confirm: "" });
        }}
        onSubmit={handlePasswordChange}
        form={passForm}
        setForm={setPassForm}
        error={passError}
      />
    </div>
  );
}

function PasswordChangeModal({
  isOpen,
  onClose,
  onSubmit,
  form,
  setForm,
  error
}: {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: () => void;
  form: any;
  setForm: any;
  error: string;
}) {
  const [show, setShow] = useState({ current: false, new: false, confirm: false });

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div className="relative bg-gray-900 w-full max-w-sm rounded-[2rem] overflow-hidden shadow-2xl border border-gray-800 p-10">
        <div className="w-14 h-14 bg-orange-500/10 text-orange-500 rounded-2xl flex items-center justify-center mb-6 border border-orange-500/20">
          <Key className="w-7 h-7" />
        </div>
        <h2 className="text-3xl font-bold text-white mb-2">비밀번호 변경</h2>
        <p className="text-xs text-gray-500 mb-8">보안을 위해 관리자 비밀번호를 주기적으로 변경하세요.</p>

        <div className="space-y-4 mb-8 text-left">
          {[
            { key: "current" as const, label: "현재 비밀번호" },
            { key: "new" as const, label: "새 비밀번호" },
            { key: "confirm" as const, label: "새 비밀번호 확인" },
          ].map((f) => (
            <div key={f.key} className="space-y-1">
              <label className="text-[10px] font-bold text-gray-400 uppercase ml-1">{f.label}</label>
              <div className="relative">
                <input
                  type={show[f.key] ? "text" : "password"}
                  value={form[f.key]}
                  onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                  inputMode="numeric"
                  pattern="[0-9]*"
                  className="w-full bg-gray-950 border border-gray-800 rounded-2xl px-5 py-4 outline-none focus:ring-2 focus:ring-orange-500 transition-all font-mono text-white"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShow({ ...show, [f.key]: !show[f.key] })}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {show[f.key] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
          ))}
          {error && (
            <div className="bg-red-50 text-red-600 px-3 py-2 rounded-lg text-[10px] font-bold flex items-center gap-2">
              <X className="w-3 h-3" />
              {error}
            </div>
          )}
        </div>

        <div className="flex gap-4 mt-4">
          <button
            onClick={onClose}
            className="flex-1 py-4 text-gray-500 font-bold text-sm hover:bg-gray-800 rounded-2xl transition-colors"
          >
            취소
          </button>
          <button
            onClick={onSubmit}
            className="flex-[2] bg-orange-600 hover:bg-orange-500 text-white font-bold py-4 rounded-2xl transition-all shadow-lg shadow-orange-900/40"
          >
            변경하기
          </button>
        </div>
      </div>
    </div>
  );
}
