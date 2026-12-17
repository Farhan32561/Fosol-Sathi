import type { Metadata } from "next";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { localizedTitle } from "../locale-server";

export function generateMetadata(): Promise<Metadata> {
  return localizedTitle("meta.title.register");
}

export default function RegisterPage() {
  return (
    <AuthFrame variant="register">
      <RegisterForm />
    </AuthFrame>
  );
}
