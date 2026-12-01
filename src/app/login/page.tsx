import { Suspense } from "react";
import LoginPage from "./page.client";

export default function LoginRoute() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-surface-muted flex items-center justify-center text-sm text-ink-muted">
          Loading...
        </div>
      }
    >
      <LoginPage />
    </Suspense>
  );
}
