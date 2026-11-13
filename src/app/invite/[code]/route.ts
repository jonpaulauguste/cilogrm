import { NextResponse, type NextRequest } from "next/server";

import { INVITE_COOKIE } from "@/features/auth/constants";
import { inviteCodeSchema } from "@/features/auth/schemas";

/**
 * Invite link: /invite/ABCD-EFGH-JKMN.
 * Remembers the code in a short-lived httpOnly cookie, then sends the visitor
 * through Google sign-in to /welcome, where it's pre-filled. Nothing is
 * validated against the database here; redemption is the only gate.
 */
export async function GET(request: NextRequest, { params }: RouteContext<"/invite/[code]">) {
  const { code } = await params;
  const parsed = inviteCodeSchema.safeParse(code);

  const response = NextResponse.redirect(new URL("/login?next=/welcome", request.url));
  if (parsed.success) {
    response.cookies.set(INVITE_COOKIE, parsed.data, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24, // a day is plenty to finish signing up
    });
  }
  return response;
}
