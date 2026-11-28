import { PublicDossierClient } from "@/components/proofdesk/PublicDossierClient";

export default async function DossierPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <PublicDossierClient slug={slug} />;
}
