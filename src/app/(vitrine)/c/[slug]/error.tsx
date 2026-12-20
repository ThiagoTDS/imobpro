"use client";

import { ErrorState } from "@/components/error-state";

export default function ShowcaseError(props: { error: unknown; retry: () => void }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-8">
      <ErrorState {...props} />
    </main>
  );
}
