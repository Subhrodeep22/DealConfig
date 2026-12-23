import { redirect } from "next/navigation";
import { ProposalEditor } from "@/components/proposals/proposal-editor";
import { getServerSession } from "@/lib/session";

export default async function NewProposalPage() {
  const session = await getServerSession();
  if (!session) {
    redirect("/login");
  }

  return <ProposalEditor mode="create" />;
}
