"use client";

import ChefPage from "@/components/views/chef";
import { PubProvider } from "@/lib/pub-context";
import { Suspense } from "react";

export default function Chef() {
  return (
    <PubProvider>
      <Suspense fallback={<div className="min-h-screen bg-gray-900 flex items-center justify-center text-white">Loading...</div>}>
        <ChefPage />
      </Suspense>
    </PubProvider>
  );
}
