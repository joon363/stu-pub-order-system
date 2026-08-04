"use client";

import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useEffect,
  useRef,
} from "react";
import { createClient } from "@/utils/supabase/client";

export interface MenuItem {
  id: string;
  name: string;
  countryCode: string;
  flag: string;
  currentPrice: number;
  initialStock: number;
  remainingStock: number;
  isSoldOut: boolean;
  description: string;
  englishName: string;
  englishDescription: string;
  overheatThreshold: number;
  overheatStatus: "auto" | "on" | "off";
}

export interface OrderItem {
  id?: number;
  menuId: string;
  quantity: number;
  remainingQuantity: number;
  name: string;
  englishName: string;
  flag: string;
  price: number;
  completedAt?: number | null;
  prepTimeSecs?: number | null;
}

export interface Order {
  id: string;
  tableNo: number;
  status: "pending" | "active" | "completed";
  isPaid: boolean;
  createdAt: number;
  completedAt: number | null;
  prepTimeSecs: number | null;
  paymentMethod: "card" | "cash";
  payName: string | null;
  items: OrderItem[];
}

export interface GlobalSettings {
  isOrderingEnabled: boolean;
  maxTableNo: number;
  adminPassword: string;
  kakaoUid: string;
  useFixedTimeRange: boolean;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  tossBankCode: string;
  isLastCallSale: boolean;
}



interface PubContextType {
  settings: GlobalSettings;
  menu: MenuItem[];
  orders: Order[];
  updateSettings: (patch: Partial<GlobalSettings>) => void;
  updateMenuItem: (id: string, patch: Partial<MenuItem>) => void;
  placeOrder: (tableNo: number, items: { menuId: string; quantity: number }[], paymentMethod?: "card" | "cash", payName?: string | null) => Promise<"ok" | "disabled" | "soldout" | "error">;
  tickKitchenItem: (orderId: string, menuId: string) => void;
  tickAllKitchenItem: (orderId: string, menuId: string) => void;
  untickKitchenItem: (orderId: string, menuId: string) => void;
  completeOrder: (orderId: string) => void;
  togglePayment: (orderId: string) => void;
  restoreOrder: (orderId: string) => void;
}

const PubContext = createContext<PubContextType | null>(null);

export function PubProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<GlobalSettings>({
    isOrderingEnabled: true,
    maxTableNo: 20,
    adminPassword: "0000",
    kakaoUid: "",
    useFixedTimeRange: false,
    bankName: "카카오뱅크",
    accountNumber: "3333373028658",
    accountHolder: "조은강",
    tossBankCode: "KAKAOBANK",
    isLastCallSale: false,
  });
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const menuRef = useRef<MenuItem[]>([]);
  const supabase = createClient();

  useEffect(() => {
    const fetchData = async () => {
      console.log("Supabase 데이터 요청 시작...");
      const [settingsRes, menuRes, ordersRes, itemsRes] = await Promise.all([
        supabase.from("global_settings").select("*").single(),
        supabase.from("menu").select("*").order("id"),
        supabase.from("orders").select("*"),
        supabase.from("order_items").select("*"),
      ]);

      if (menuRes.error) {
        console.error("메뉴 요청 실패:", menuRes.error);
      } else {
        console.log("메뉴 요청 성공! 데이터 개수:", menuRes.data?.length);
        console.log("메뉴 첫 번째 데이터 샘플:", menuRes.data?.[0]);
      }

      if (settingsRes.error) {
        console.error("설정 요청 실패:", settingsRes.error);
      } else {
        console.log("설정 요청 성공:", settingsRes.data);
      }

      if (settingsRes.data) {
        setSettings({
          isOrderingEnabled: settingsRes.data.isOrderingEnabled,
          maxTableNo: settingsRes.data.maxTableNo,
          adminPassword: settingsRes.data.adminPassword,
          kakaoUid: settingsRes.data.kakaoUid || "",
          useFixedTimeRange: settingsRes.data.useFixedTimeRange ?? false,
          bankName: settingsRes.data.bankName || "카카오뱅크",
          accountNumber: settingsRes.data.accountNumber || "3333373028658",
          accountHolder: settingsRes.data.accountHolder || "조은강",
          tossBankCode: settingsRes.data.tossBankCode || "KAKAOBANK",
          isLastCallSale: settingsRes.data.isLastCallSale ?? false,
        });
      }

      if (menuRes.data) {
        setMenu(menuRes.data as MenuItem[]);
        menuRef.current = menuRes.data as MenuItem[];
      }

      if (ordersRes.data && itemsRes.data && menuRes.data) {
        const assembledOrders = ordersRes.data.map((o: any) => ({
          ...o,
          items: itemsRes.data.filter((i: any) => i.orderId === o.id).map((i: any) => {
            const m = (menuRes.data as MenuItem[]).find(m => m.id === i.menuId);
            return {
              ...i,
              name: m?.name || "Unknown",
              englishName: m?.englishName || "Unknown",
              flag: m?.flag || "",
              price: i.price ?? (m?.currentPrice || 0)
            };
          }),
        }));
        setOrders(assembledOrders);
      }
    };

    fetchData();

    // Subscribe to changes
    const channel = supabase.channel('schema-db-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'global_settings' }, (payload) => {
        setSettings((prev) => ({ ...prev, ...(payload.new as any) }));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'menu' }, (payload) => {
        if (payload.eventType === 'UPDATE') {
          setMenu((prev) => prev.map((item) => item.id === payload.new.id ? { ...item, ...(payload.new as any) } : item));
        } else if (payload.eventType === 'INSERT') {
          setMenu((prev) => {
            const next = [...prev, payload.new as MenuItem];
            menuRef.current = next;
            return next;
          });
        } else if (payload.eventType === 'DELETE') {
          setMenu((prev) => {
            const next = prev.filter(m => m.id !== payload.old.id);
            menuRef.current = next;
            return next;
          });
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload) => {
        if (payload.eventType === 'UPDATE') {
          setOrders((prev) => prev.map((o) => o.id === payload.new.id ? { ...o, ...(payload.new as any) } : o));
        } else if (payload.eventType === 'INSERT') {
          setOrders((prev) => [...prev, { ...(payload.new as any), items: [] }]);
        } else if (payload.eventType === 'DELETE') {
          setOrders((prev) => prev.filter((o) => o.id !== payload.old.id));
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, (payload) => {
        if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
          setOrders((prev) => prev.map(o => {
            if (o.id !== payload.new.orderId) return o;
            const m = menuRef.current.find(m => m.id === payload.new.menuId);
            const hydratedItem = {
              ...payload.new as any,
              name: m?.name || "Unknown",
              englishName: m?.englishName || "Unknown",
              flag: m?.flag || "",
              price: (payload.new as any).price ?? (m?.currentPrice || 0)
            };
            const existingIdx = o.items.findIndex(i => i.id === hydratedItem.id);
            let newItems;
            if (existingIdx > -1) {
              newItems = [...o.items];
              newItems[existingIdx] = hydratedItem;
            } else {
              newItems = [...o.items, hydratedItem];
            }
            return { ...o, items: newItems };
          }));
        } else if (payload.eventType === 'DELETE') {
          setOrders((prev) => prev.map(o => ({
            ...o,
            items: o.items.filter(i => i.id !== payload.old.id)
          })));
        }
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const updateSettings = useCallback(async (patch: Partial<GlobalSettings>) => {
    // Optimistic
    setSettings((prev) => ({ ...prev, ...patch }));
    await supabase.from("global_settings").update(patch).eq("id", 1);
  }, []);

  const updateMenuItem = useCallback(async (id: string, patch: Partial<MenuItem>) => {
    // Optimistic
    setMenu((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
    await supabase.from("menu").update(patch).eq("id", id);
  }, []);

  const placeOrder = useCallback(
    async (tableNo: number, cartItems: { menuId: string; quantity: number }[], paymentMethod: "card" | "cash" = "card", payName: string | null = null): Promise<"ok" | "disabled" | "soldout" | "error"> => {
      // Re-read latest state
      const { data: currentSettings } = await supabase.from("global_settings").select("*").single();
      if (!currentSettings?.isOrderingEnabled) return "disabled";

      const { data: currentMenu } = await supabase.from("menu").select("*");
      if (!currentMenu) return "disabled";

      let soldOutItem = false;
      for (const ci of cartItems) {
        const item = currentMenu.find((x: any) => x.id === ci.menuId);
        if (item?.isSoldOut) { soldOutItem = true; break; }
      }
      if (soldOutItem) return "soldout";

      const orderId = String(Date.now()); // simple id
      const newOrder = {
        id: orderId,
        tableNo,
        status: "pending",
        isPaid: false,
        paymentMethod,
        payName,
        createdAt: Date.now(),
        completedAt: null,
        prepTimeSecs: null,
      };

      const { error: orderError } = await supabase.from("orders").insert(newOrder);
      if (orderError) {
        console.error("Failed to insert order:", orderError);
        return "error";
      }

      const itemsToInsert = cartItems.map((ci) => {
        return {
          orderId,
          menuId: ci.menuId,
          quantity: ci.quantity,
          remainingQuantity: ci.quantity,
          price: currentSettings?.isLastCallSale 
            ? Math.floor((currentMenu.find(m => m.id === ci.menuId)?.currentPrice || 0) * 0.8 / 10) * 10 
            : (currentMenu.find(m => m.id === ci.menuId)?.currentPrice || 0)
        };
      });

      const { error: itemsError } = await supabase.from("order_items").insert(itemsToInsert);
      if (itemsError) {
        console.error("Failed to insert order items:", itemsError);
        // Delete the orphaned order as a basic rollback
        await supabase.from("orders").delete().eq("id", orderId);
        return "error";
      }

      // Decrease stock (fire and forget, or we could check errors here too)
      for (const ci of cartItems) {
        const item = currentMenu.find((x: any) => x.id === ci.menuId);
        if (item) {
          const newStock = Math.max(0, item.remainingStock - ci.quantity);
          await supabase.from("menu").update({
            remainingStock: newStock,
            isSoldOut: newStock <= 0,
          }).eq("id", item.id);
        }
      }

      return "ok";
    },
    []
  );

  // Helper to reliably check DB and complete order
  const checkAndCompleteOrder = async (orderId: string, currentOrderCreatedAt: number, currentOrderIsPaid: boolean) => {
    const { data: items } = await supabase.from("order_items").select("remainingQuantity").eq("orderId", orderId);
    if (items && items.every(i => i.remainingQuantity === 0)) {
      if (currentOrderIsPaid) {
        const now = Date.now();
        await supabase.from("orders").update({
          status: "completed",
          completedAt: now,
          prepTimeSecs: Math.round((now - currentOrderCreatedAt) / 1000),
        }).eq("id", orderId);
      }
    }
  };

  const tickKitchenItem = useCallback(async (orderId: string, menuId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const item = order.items.find((i) => i.menuId === menuId);
    if (!item || item.remainingQuantity <= 0) return;

    const newRem = item.remainingQuantity - 1;
    let patch: any = { remainingQuantity: newRem };
    
    if (newRem === 0) {
      const now = Date.now();
      patch.completedAt = now;
      patch.prepTimeSecs = Math.round((now - order.createdAt) / 1000);
    }

    await supabase.from("order_items").update(patch).eq("id", item.id);

    if (newRem === 0) {
      await checkAndCompleteOrder(orderId, order.createdAt, order.isPaid);
    }
  }, [orders]);

  const tickAllKitchenItem = useCallback(async (orderId: string, menuId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const item = order.items.find((i) => i.menuId === menuId);
    if (!item) return;

    const now = Date.now();
    const patch = { 
      remainingQuantity: 0,
      completedAt: now,
      prepTimeSecs: Math.round((now - order.createdAt) / 1000)
    };
    await supabase.from("order_items").update(patch).eq("id", item.id);

    // Check for completion after update
    await checkAndCompleteOrder(orderId, order.createdAt, order.isPaid);
  }, [orders]);

  const untickKitchenItem = useCallback(async (orderId: string, menuId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;

    const item = order.items.find((i) => i.menuId === menuId);
    if (!item) return;

    const newRem = Math.min(item.quantity, item.remainingQuantity + 1);
    const patch: any = { remainingQuantity: newRem };
    if (newRem > 0) {
      patch.completedAt = null;
      patch.prepTimeSecs = null;
    }
    await supabase.from("order_items").update(patch).eq("id", item.id);
  }, [orders]);

  const completeOrder = useCallback(async (orderId: string) => {
    const order = orders.find((o) => o.id === orderId);
    if (!order) return;
    const now = Date.now();
    await supabase.from("orders").update({
      status: "completed",
      completedAt: now,
      prepTimeSecs: Math.round((now - order.createdAt) / 1000),
    }).eq("id", orderId);
  }, [orders]);

  const restoreOrder = useCallback(async (orderId: string) => {
    await supabase.from("orders").update({
      status: "active",
      completedAt: null,
      prepTimeSecs: null,
    }).eq("id", orderId);
  }, []);

  const togglePayment = useCallback(async (orderId: string) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const newIsPaid = !order.isPaid;
    const allItemsDone = order.items.every(i => i.remainingQuantity === 0);

    let newStatus = order.status;
    if (newIsPaid) {
      if (allItemsDone) {
        newStatus = "completed";
      } else {
        newStatus = "active";
      }
    } else {
      newStatus = "pending";
    }

    if (newStatus === "completed" && newIsPaid && allItemsDone) {
      const now = Date.now();
      await supabase.from("orders").update({
        isPaid: newIsPaid,
        status: newStatus,
        completedAt: now,
        prepTimeSecs: Math.round((now - order.createdAt) / 1000),
      }).eq("id", orderId);
    } else {
      const patch: any = { isPaid: newIsPaid, status: newStatus };
      if (!newIsPaid) {
        patch.completedAt = null;
        patch.prepTimeSecs = null;
      }
      await supabase.from("orders").update(patch).eq("id", orderId);
    }
  }, [orders]);

  return (
    <PubContext.Provider
      value={{
        settings,
        menu,
        orders,
        updateSettings,
        updateMenuItem,
        placeOrder,
        tickKitchenItem,
        tickAllKitchenItem,
        untickKitchenItem,
        completeOrder,
        togglePayment,
        restoreOrder,
      }}
    >
      {children}
    </PubContext.Provider>
  );
}

export function usePub() {
  const ctx = useContext(PubContext);
  if (!ctx) throw new Error("usePub must be used within PubProvider");
  return ctx;
}
