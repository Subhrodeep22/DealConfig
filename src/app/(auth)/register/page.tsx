import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/auth/register-form";
import { getServerSession } from "@/lib/session";

type RegisterPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function RegisterPage({
  searchParams,
}: RegisterPageProps) {
  const query = await searchParams;
  const session = await getServerSession();
  if (session && query.sig === undefined) {
    redirect("/dashboard");
  }

  return <RegisterForm />;
}
