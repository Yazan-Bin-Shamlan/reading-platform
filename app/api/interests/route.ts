import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cleanInterests, interestIds } from "@/lib/interests";

const schema = z.object({ interests: z.array(z.enum(interestIds)).min(1).max(interestIds.length) });

/** Saves the reader's interests (at least one); their suggested books follow them. */
export async function PUT(req: NextRequest) {
  const user = await requireUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const interests = cleanInterests(parsed.data.interests);
  await db.profile.update({ where: { id: user.id }, data: { interests } });
  return NextResponse.json({ interests });
}
