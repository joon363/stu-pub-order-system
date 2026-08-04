"use client";

import React from "react";
import UserOrderingPage from "@/components/views/user-ordering";
import { PubProvider } from "@/lib/pub-context";
import { useParams } from "next/navigation";

export default function OrderPage() {
  const params = useParams();
  const tableNo = params.tableNo as string;

  return (
    <PubProvider>
      <UserOrderingPage tableNo={tableNo} />
    </PubProvider>
  );
}
