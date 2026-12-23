import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { getServerSession } from "@/lib/session";

export default async function RegisterPage() {
  const session = await getServerSession();
  if (session) {
    redirect("/dashboard");
  }

  return <RegisterForm />;
}
