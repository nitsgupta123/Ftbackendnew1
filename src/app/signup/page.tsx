import { Suspense } from "react";
import SignupPage from "./page.client";

export default function SignupRoute() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface-muted flex items-center justify-center text-sm text-ink-muted">
          Loading...
        </div>
      }
    >
      <SignupPage />
    </Suspense>
  );
}
