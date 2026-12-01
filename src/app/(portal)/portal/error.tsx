"use client";

import { ErrorState } from "@/components/error-state";

export default function PortalError(props: { error: unknown; retry: () => void }) {
  return <ErrorState {...props} />;
}
