"use client";

import { useMemo, useRef, useState, useCallback } from "react";
import { usePub } from "@/lib/pub-context";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  BarChart,
  Bar,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  PieChart,
  Pie,
} from "recharts";
import { Download, TrendingUp, ShoppingBag, Banknote, Clock, Upload, Radio, X } from "lucide-react";

// ─── Constants ───────────────────────────────────────────────────────────────
const GOAL_REVENUE = 2235901;
const FIXED_START = new Date("2026-05-07T19:00:00+09:00").getTime();
const FIXED_END = new Date("2026-05-08T01:30:00+09:00").getTime();

function formatWon(v: number) { return `₩${v.toLocaleString()}`; }
function formatHHMM(ts: number) {
  const d = new Date(ts);
  return `${d.getHours().toString().padStart(2, "0")}:${d.getMinutes().toString().padStart(2, "0")}`;
}
function formatMMSS(secs: number) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${m}m ${s.toString().padStart(2, "0")}s`;
}

// ─── CSV Parser ──────────────────────────────────────────────────────────────
// Expected CSV columns (from our export):
// OrderId, Table, Status, PaymentMethod, IsPaid, CreatedAt, CompletedAt, PrepTime, Items, Revenue
function parseCsvToOrders(csvText: string): { orders: any[]; menu: any[] } {
  const lines = csvText.split("\n").map(l => l.trim()).filter(Boolean);
  if (lines.length < 2) return { orders: [], menu: [] };

  const headers = lines[0].split(",").map(h => h.replace(/^"|"$/g, "").trim());
  const rows = lines.slice(1).map(line => {
    // Handle quoted fields
    const cols: string[] = [];
    let inQuote = false;
    let current = "";
    for (const ch of line) {
      if (ch === '"') { inQuote = !inQuote; }
      else if (ch === "," && !inQuote) { cols.push(current); current = ""; }
      else { current += ch; }
    }
    cols.push(current);
    const row: Record<string, string> = {};
    headers.forEach((h, i) => { row[h] = (cols[i] ?? "").trim(); });
    return row;
  });

  // Reconstruct menu from item names seen across orders
  const menuMap: Record<string, any> = {};
  const orders = rows.map(r => {
    const items = r.Items?.split(",").map(s => s.trim()).filter(Boolean).map(s => {
      const match = s.match(/^(.+?)×(\d+)$/);
      const name = match?.[1]?.trim() ?? s;
      const quantity = parseInt(match?.[2] ?? "1", 10);
      const menuId = name;
      if (!menuMap[menuId]) {
        menuMap[menuId] = { id: menuId, name, flag: "", initialStock: 0, remainingStock: 0, currentPrice: 0 };
      }
      menuMap[menuId].initialStock += quantity;
      return { menuId, name, quantity, price: 0, remainingQuantity: 0 };
    }) ?? [];

    const revenue = parseFloat(r.Revenue ?? "0") || 0;
    // Distribute revenue across items evenly if no price info
    if (items.length > 0) {
      const totalQty = items.reduce((s: number, i: any) => s + i.quantity, 0);
      items.forEach((item: any) => {
        item.price = totalQty > 0 ? Math.round(revenue / totalQty) : 0;
      });
    }

    const prepTimeSecs = (() => {
      const pt = r.PrepTime ?? "";
      const match = pt.match(/(\d+)m\s*(\d+)s/);
      return match ? parseInt(match[1]) * 60 + parseInt(match[2]) : null;
    })();

    return {
      id: r.OrderId ?? "",
      tableNo: parseInt(r.Table ?? "0", 10),
      status: r.Status === "completed" ? "completed" : "active",
      paymentMethod: r.PaymentMethod ?? "card",
      isPaid: r.IsPaid === "true",
      createdAt: new Date(r.CreatedAt ?? "").getTime() || Date.now(),
      completedAt: r.CompletedAt ? new Date(r.CompletedAt).getTime() : null,
      prepTimeSecs,
      items,
    };
  }).filter(o => o.id);

  return { orders, menu: Object.values(menuMap) };
}

// ─── Chart data hooks ────────────────────────────────────────────────────────
function useChart1Data(orders: any[], useFixedTimeRange: boolean) {
  return useMemo(() => {
    const sorted = [...orders].sort((a, b) => a.createdAt - b.createdAt);
    if (sorted.length === 0) return [];
    const start = useFixedTimeRange ? FIXED_START : sorted[0].createdAt;
    const end = useFixedTimeRange ? FIXED_END : sorted[sorted.length - 1].createdAt;
    const SLOT_MS = 15 * 60 * 1000;
    const numSlots = Math.ceil((end - start) / SLOT_MS) + 1;
    const slots = Array.from({ length: numSlots }, (_, i) => ({ time: start + i * SLOT_MS, orders: 0, revenue: 0 }));
    for (const order of sorted) {
      const idx = Math.floor((order.createdAt - start) / SLOT_MS);
      if (idx < 0 || idx >= numSlots) continue;
      slots[idx].orders += 1;
      slots[idx].revenue += order.items.reduce((s: number, item: any) => s + item.price * item.quantity, 0);
    }
    let cumOrders = 0, cumRevenue = 0;
    return slots.map(s => {
      cumOrders += s.orders;
      cumRevenue += s.revenue;
      return { label: formatHHMM(s.time), cumOrders, cumRevenue };
    });
  }, [orders, useFixedTimeRange]);
}

function useChart2Data(orders: any[], menu: any[], useFixedTimeRange: boolean) {
  return useMemo(() => {
    const sorted = [...orders].sort((a, b) => a.createdAt - b.createdAt);
    if (sorted.length === 0 || menu.length === 0) return { data: [], menuItems: [] };
    const start = useFixedTimeRange ? FIXED_START : sorted[0].createdAt;
    const end = useFixedTimeRange ? FIXED_END : sorted[sorted.length - 1].createdAt;
    const SLOT_MS = 15 * 60 * 1000;
    const numSlots = Math.ceil((end - start) / SLOT_MS) + 1;
    const menuSold: Record<string, number[]> = {};
    menu.forEach(m => { menuSold[m.id] = Array(numSlots).fill(0); });
    for (const order of sorted) {
      const idx = Math.floor((order.createdAt - start) / SLOT_MS);
      if (idx < 0 || idx >= numSlots) continue;
      for (const item of order.items) {
        if (menuSold[item.menuId]) menuSold[item.menuId][idx] += item.quantity;
      }
    }
    const data = Array.from({ length: numSlots }, (_, i) => {
      const row: Record<string, any> = { label: formatHHMM(start + i * SLOT_MS) };
      menu.forEach(m => {
        const cumSold = menuSold[m.id].slice(0, i + 1).reduce((a: number, b: number) => a + b, 0);
        const pct = m.initialStock > 0 ? Math.min(100, (cumSold / m.initialStock) * 100) : 0;
        row[m.id] = parseFloat(pct.toFixed(1));
      });
      return row;
    });
    return { data, menuItems: menu };
  }, [orders, menu, useFixedTimeRange]);
}

// ─── Chart 3: Total Revenue per Menu ─────────────────────────────────────────
function useRevenueData(orders: any[], menu: any[]) {
  return useMemo(() => {
    const allOrders = orders.filter(o => o.status === "completed" || o.isPaid);
    if (allOrders.length === 0 || menu.length === 0) return [];
    const revenueSums: Record<string, number> = {};
    menu.forEach(m => { revenueSums[m.id] = 0; });
    for (const order of allOrders) {
      for (const item of order.items) {
        if (revenueSums[item.menuId] !== undefined) revenueSums[item.menuId] += item.price * item.quantity;
      }
    }
    return menu
      .map(m => ({
        name: m.name,
        revenue: revenueSums[m.id] || 0,
        label: formatWon(revenueSums[m.id] || 0),
      }))
      .filter(d => d.revenue > 0)
      .sort((a, b) => b.revenue - a.revenue);
  }, [orders, menu]);
}

// ─── Chart 4: Avg Prep Time per Menu ─────────────────────────────────────────
function usePrepTimeData(orders: any[], menu: any[]) {
  return useMemo(() => {
    if (orders.length === 0 || menu.length === 0) return [];
    const timeSums: Record<string, { total: number; count: number }> = {};
    menu.forEach(m => { timeSums[m.id] = { total: 0, count: 0 }; });
    
    for (const order of orders) {
      for (const item of order.items) {
        // 아이템 개별 걸린 시간이 있으면 우선 사용, 없으면(과거 데이터) 주문 완료 시간을 사용
        const prepSecs = item.prepTimeSecs != null ? item.prepTimeSecs : (order.status === "completed" ? order.prepTimeSecs : null);
        if (prepSecs != null && timeSums[item.menuId]) {
          timeSums[item.menuId].total += prepSecs;
          timeSums[item.menuId].count += 1;
        }
      }
    }
    
    return menu
      .map(m => ({
        name: m.name,
        avgSecs: timeSums[m.id].count > 0 ? Math.round(timeSums[m.id].total / timeSums[m.id].count) : 0,
      }))
      .sort((a, b) => b.avgSecs - a.avgSecs);
  }, [orders, menu]);
}

// ─── Palette ─────────────────────────────────────────────────────────────────
const LINE_COLORS = ["#60a5fa", "#34d399", "#f472b6", "#fb923c", "#a78bfa", "#facc15", "#22d3ee", "#f87171", "#86efac", "#fbbf24"];

// ─── Stat Card ────────────────────────────────────────────────────────────────
function StatCard({ icon, label, value, sub, color }: { icon: React.ReactNode; label: string; value: string; sub?: React.ReactNode; color: string }) {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex items-center gap-4">
      <div className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${color}`}>{icon}</div>
      <div className="min-w-0">
        <p className="text-gray-500 text-xs font-bold uppercase tracking-widest mb-0.5">{label}</p>
        <p className="text-white font-bold text-2xl leading-tight truncate">{value}</p>
        {sub && <p className="text-gray-400 text-xs mt-0.5">{sub}</p>}
      </div>
    </div>
  );
}

const DarkTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 shadow-xl text-xs">
      <p className="text-gray-400 font-bold mb-1">{label}</p>
      {payload.map((p: any) => (
        <p key={p.dataKey} style={{ color: p.color }} className="font-bold">
          {p.name}: {typeof p.value === "number" && p.value > 100 ? formatWon(p.value) : p.value}
        </p>
      ))}
    </div>
  );
};

// ─── Main ─────────────────────────────────────────────────────────────────────
export default function DataPage() {
  const { orders: liveOrders, menu: liveMenu, settings, updateSettings } = usePub();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // CSV upload state
  const [uploadedOrders, setUploadedOrders] = useState<any[] | null>(null);
  const [uploadedMenu, setUploadedMenu] = useState<any[] | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string>("");

  const isViewingCsv = uploadedOrders !== null;
  const orders = isViewingCsv ? uploadedOrders : liveOrders;
  const menu = isViewingCsv ? (uploadedMenu ?? []) : liveMenu;

  const handleFileUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadedFileName(file.name);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      const { orders: parsedOrders, menu: parsedMenu } = parseCsvToOrders(text);
      setUploadedOrders(parsedOrders);
      setUploadedMenu(parsedMenu);
    };
    reader.readAsText(file, "utf-8");
    // Reset input so same file can be re-uploaded
    e.target.value = "";
  }, []);

  const handleClearCsv = () => {
    setUploadedOrders(null);
    setUploadedMenu(null);
    setUploadedFileName("");
  };

  // Derived stats
  const activeOrders = orders.filter(o => o.status === "active");
  const completedOrders = orders.filter(o => o.status === "completed");
  const totalRevenue = completedOrders.reduce((sum, o) =>
    sum + o.items.reduce((s: number, item: any) => s + item.price * item.quantity, 0), 0);
  const avgRevenuePerOrder = completedOrders.length > 0
    ? Math.round(totalRevenue / completedOrders.length)
    : 0;

  const completedWithTime = completedOrders.filter(o => o.prepTimeSecs != null);
  const avgPrepTimeTotal = completedWithTime.length > 0
    ? Math.round(completedWithTime.reduce((s, o) => s + (o.prepTimeSecs ?? 0), 0) / completedWithTime.length)
    : 0;

  const totalOrdersCount = orders.length;
  const revenueDiffPct = GOAL_REVENUE > 0 ? ((totalRevenue - GOAL_REVENUE) / GOAL_REVENUE) * 100 : 0;
  const isRevenuePositive = revenueDiffPct >= 0;

  const chart1Data = useChart1Data(orders, settings.useFixedTimeRange);
  const { data: chart2Data, menuItems } = useChart2Data(orders, menu, settings.useFixedTimeRange);
  const chart3Data = useRevenueData(orders, menu);
  const chart4Data = usePrepTimeData(orders, menu);

  // Export CSV
  const exportCsv = () => {
    if (liveOrders.length === 0) return;
    const rows = liveOrders.map(o => ({
      OrderId: o.id, Table: o.tableNo, Status: o.status,
      PaymentMethod: o.paymentMethod, IsPaid: o.isPaid,
      CreatedAt: new Date(o.createdAt).toLocaleString("ko-KR"),
      CompletedAt: o.completedAt ? new Date(o.completedAt).toLocaleString("ko-KR") : "",
      PrepTime: o.prepTimeSecs != null ? formatMMSS(o.prepTimeSecs) : "",
      Items: o.items.map((i: any) => `${i.name}×${i.quantity}`).join(", "),
      Revenue: o.items.reduce((s: number, i: any) => s + i.price * i.quantity, 0),
    }));
    const headers = Object.keys(rows[0]);
    const csv = [headers.join(","), ...rows.map(r => headers.map(h => JSON.stringify((r as any)[h] ?? "")).join(","))].join("\n");
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `pub_data_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex-1 overflow-auto bg-gray-950 min-h-0">
      {/* ── CSV Banner ──────────────────────────────────────────────────────── */}
      {isViewingCsv && (
        <div className="bg-orange-500/15 border-b border-orange-500/30 px-6 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-orange-400 animate-pulse" />
            <p className="text-orange-400 font-bold text-sm">
              업로드된 파일을 보고 있습니다: <span className="font-mono text-orange-300">{uploadedFileName}</span>
            </p>
          </div>
          <button
            onClick={handleClearCsv}
            className="flex items-center gap-2 bg-orange-500/20 hover:bg-orange-500/30 text-orange-300 font-bold text-xs px-4 py-2 rounded-xl border border-orange-500/30 transition-all"
          >
            <Radio className="w-3.5 h-3.5" />
            실시간 현황으로 돌아가기
          </button>
        </div>
      )}

      <div className="p-6 space-y-6">
        {/* ── Stat Cards ──────────────────────────────────────────────────────── */}
        <div className="grid grid-cols-4 gap-4">
          <StatCard
            icon={<ShoppingBag className="w-6 h-6 text-blue-400" />}
            label="총 주문 수"
            value={`${totalOrdersCount}건`}
            sub={`진행 ${activeOrders.length} / 완료 ${completedOrders.length}`}
            color="bg-blue-500/10"
          />
          <StatCard
            icon={<Banknote className="w-6 h-6 text-green-400" />}
            label="총 매출"
            value={formatWon(totalRevenue)}
            sub={`목표 ${formatWon(GOAL_REVENUE)}`}
            color="bg-green-500/10"
          />
          <StatCard
            icon={<TrendingUp className={`w-6 h-6 ${isRevenuePositive ? "text-green-400" : "text-red-400"}`} />}
            label="수익 현황"
            value={isRevenuePositive ? `+${revenueDiffPct.toFixed(1)}%` : `${revenueDiffPct.toFixed(1)}%`}
            sub={
              <span className={`font-bold flex items-center gap-0.5 ${isRevenuePositive ? "text-green-500" : "text-red-500"}`}>
                {isRevenuePositive ? "▲" : "▼"} {formatWon(Math.abs(totalRevenue - GOAL_REVENUE))}
              </span>
            }
            color={isRevenuePositive ? "bg-green-500/10" : "bg-red-500/10"}
          />
          <StatCard
            icon={<TrendingUp className="w-6 h-6 text-purple-400" />}
            label="주문당 매출"
            value={avgRevenuePerOrder > 0 ? formatWon(avgRevenuePerOrder) : "—"}
            sub="객단가"
            color="bg-purple-500/10"
          />
        </div>

        {/* ── Time range selection ─────────────────────────────────────────────────── */}
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-gray-600 uppercase tracking-widest">시간 기준:</span>
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer group">
              <div className="relative flex items-center justify-center">
                <input
                  type="radio"
                  name="useFixedTimeRange"
                  checked={!settings.useFixedTimeRange}
                  onChange={() => updateSettings({ useFixedTimeRange: false })}
                  className="peer appearance-none w-4 h-4 border-2 border-gray-700 rounded-full checked:border-blue-500 transition-all"
                />
                <div className="absolute w-2 h-2 rounded-full bg-blue-500 scale-0 peer-checked:scale-100 transition-transform" />
              </div>
              <span className={`text-xs font-bold transition-colors ${!settings.useFixedTimeRange ? "text-blue-400" : "text-gray-500"}`}>
                데이터 기준 (자동)
              </span>
            </label>

            <label className="flex items-center gap-2 cursor-pointer group">
              <div className="relative flex items-center justify-center">
                <input
                  type="radio"
                  name="useFixedTimeRange"
                  checked={settings.useFixedTimeRange}
                  onChange={() => updateSettings({ useFixedTimeRange: true })}
                  className="peer appearance-none w-4 h-4 border-2 border-gray-700 rounded-full checked:border-blue-500 transition-all"
                />
                <div className="absolute w-2 h-2 rounded-full bg-blue-500 scale-0 peer-checked:scale-100 transition-transform" />
              </div>
              <span className={`text-xs font-bold transition-colors ${settings.useFixedTimeRange ? "text-blue-400" : "text-gray-500"}`}>
                고정 (19:00 ~ 01:30)
              </span>
            </label>
          </div>
        </div>

        {/* ── Charts ───────────────────────────────────────────────────────────── */}
        <div className="grid grid-cols-2 gap-4">
          {/* Chart 1 */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex flex-col gap-3">
            <p className="text-white font-bold text-sm">누적 주문 & 매출</p>
            {chart1Data.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-gray-700 text-sm font-bold">주문 데이터 없음</div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={chart1Data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="label" tick={{ fill: "#6b7280", fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis yAxisId="orders" orientation="left" tick={{ fill: "#6b7280", fontSize: 10 }} label={{ value: "주문", angle: -90, position: "insideLeft", fill: "#6b7280", fontSize: 10 }} />
                  <YAxis
                    yAxisId="revenue"
                    orientation="right"
                    domain={[0, (dataMax: number) => Math.max(dataMax, 2500000)]}
                    tick={{ fill: "#6b7280", fontSize: 10 }}
                    tickFormatter={v => `${(v / 10000).toFixed(0)}만`}
                    label={{ value: "원", angle: 90, position: "insideRight", fill: "#6b7280", fontSize: 10 }}
                  />
                  <Tooltip content={<DarkTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 11, color: "#9ca3af" }} />
                  <ReferenceLine yAxisId="revenue" y={GOAL_REVENUE} stroke="#34d399" strokeDasharray="5 5" label={{ value: `목표 ${formatWon(GOAL_REVENUE)}`, fill: "#34d399", fontSize: 9, position: "right" }} />
                  <Line yAxisId="orders" type="monotone" dataKey="cumOrders" name="누적 주문" stroke="#60a5fa" strokeWidth={2} dot={false} />
                  <Line yAxisId="revenue" type="monotone" dataKey="cumRevenue" name="누적 매출" stroke="#34d399" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Chart 2 */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex flex-col gap-3">
            <p className="text-white font-bold text-sm">메뉴별 판매율 (%)</p>
            {chart2Data.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-gray-700 text-sm font-bold">주문 데이터 없음</div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <LineChart data={chart2Data}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" />
                  <XAxis dataKey="label" tick={{ fill: "#6b7280", fontSize: 10 }} interval="preserveStartEnd" />
                  <YAxis domain={[0, 100]} tick={{ fill: "#6b7280", fontSize: 10 }} tickFormatter={v => `${v}%`} />
                  <Tooltip content={<DarkTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 10, color: "#9ca3af" }} />
                  {menuItems.map((m, i) => (
                    <Line key={m.id} type="monotone" dataKey={m.id} name={`${m.name}`} stroke={LINE_COLORS[i % LINE_COLORS.length]} strokeWidth={1.5} dot={false} />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Chart 3: Donut Chart */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex flex-col gap-3">
            <p className="text-white font-bold text-sm">메뉴별 매출 비중</p>
            {chart3Data.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-gray-700 text-sm font-bold py-20">판매 데이터 없음</div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <PieChart>
                  <Pie
                    data={chart3Data}
                    dataKey="revenue"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={5}
                    stroke="none"
                    label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                    labelLine={true}
                  >
                    {chart3Data.map((_, i) => (
                      <Cell key={i} fill={LINE_COLORS[i % LINE_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const { name, value } = payload[0];
                      return (
                        <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 shadow-xl text-xs">
                          <p className="text-gray-400 font-bold mb-1">{name}</p>
                          <p className="text-purple-400 font-bold">매출: {formatWon(value as number)}</p>
                        </div>
                      );
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
          </div>

          {/* Chart 4: Vertical Bar Chart */}
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5 flex flex-col gap-3">
            <p className="text-white font-bold text-sm">메뉴별 평균 조리 시간</p>
            {chart4Data.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-gray-700 text-sm font-bold py-20">데이터 없음</div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={chart4Data} margin={{ top: 20, right: 30, left: 20, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1f2937" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: "#9ca3af", fontSize: 10 }}
                    angle={-45}
                    textAnchor="end"
                    interval={0}
                  />
                  <YAxis
                    tick={{ fill: "#6b7280", fontSize: 10 }}
                    tickFormatter={v => formatMMSS(v)}
                  />
                  <Tooltip
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      return (
                        <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 shadow-xl text-xs">
                          <p className="text-gray-400 font-bold mb-1">{label}</p>
                          <p className="text-orange-400 font-bold">평균: {formatMMSS(payload[0].value as number)}</p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="avgSecs" radius={[6, 6, 0, 0]} barSize={30}>
                    {chart4Data.map((_, i) => (
                      <Cell key={i} fill={LINE_COLORS[i % LINE_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* ── Export / Import ───────────────────────────────────────────────────── */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-5">
          <p className="text-white font-bold text-sm mb-4 flex items-center gap-2">
            <Download className="w-4 h-4 text-gray-400" />
            데이터 내보내기 / 불러오기
          </p>
          <div className="flex gap-3 flex-wrap">
            <button
              onClick={exportCsv}
              className="flex items-center gap-2 bg-green-700 hover:bg-green-600 text-white text-sm font-bold px-4 py-2.5 rounded-xl transition-all active:scale-95"
            >
              <Download className="w-4 h-4" />
              CSV 내보내기 (현재 실시간 데이터)
            </button>

            <button
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-2 bg-orange-700 hover:bg-orange-600 text-white text-sm font-bold px-4 py-2.5 rounded-xl transition-all active:scale-95"
            >
              <Upload className="w-4 h-4" />
              {isViewingCsv ? "다른 CSV 불러오기" : "CSV 업로드 후 그래프 보기"}
            </button>

            {isViewingCsv && (
              <button
                onClick={handleClearCsv}
                className="flex items-center gap-2 bg-gray-800 hover:bg-gray-700 text-gray-300 text-sm font-bold px-4 py-2.5 rounded-xl border border-gray-700 transition-all active:scale-95"
              >
                <X className="w-4 h-4" />
                업로드 파일 닫기
              </button>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            className="hidden"
            onChange={handleFileUpload}
          />
        </div>
      </div>
    </div>
  );
}
