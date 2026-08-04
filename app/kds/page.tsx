"use client";

import KDSPage from "@/components/views/kds";
import { PubProvider } from "@/lib/pub-context";

export default function KDS() {
  return (
    <PubProvider>
      <KDSPage />
    </PubProvider>
  );
}
