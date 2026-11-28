import { NextRequest, NextResponse } from "next/server";
import { getDossierBySlug } from "@/lib/store/dossiers";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const dossier = getDossierBySlug(slug);

  if (!dossier) {
    return NextResponse.json(
      {
        error: `Sponsor dossier '${slug}' not found`,
        slug,
      },
      { status: 404 },
    );
  }

  return NextResponse.json(dossier, { status: 200 });
}
