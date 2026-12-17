import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { LoginForm } from "@/components/auth/LoginForm";
import { LoadingBlock } from "@/components/ui/States";
import { localizedTitle } from "../locale-server";

export function generateMetadata(): Promise<Metadata> {
  return localizedTitle("meta.title.login");
}

export default function LoginPage() {
  return (
    <AuthFrame variant="login">
      <Suspense fallback={<LoadingBlock rows={2} />}>
        <LoginForm />
      </Suspense>
    </AuthFrame>
  );
}
