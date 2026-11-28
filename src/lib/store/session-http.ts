import { NextRequest, NextResponse } from "next/server";
import {
  getOrCreateSessionState,
  type SessionGuardrailState,
} from "@/lib/store/dossiers";

export const SESSION_COOKIE_NAME = "proofdesk_session_id";
export const SESSION_HEADER_NAME = "x-proofdesk-session";

export function resolveRequestSession(req: NextRequest): {
  state: SessionGuardrailState;
  isNew: boolean;
} {
  const fromHeader = req.headers.get(SESSION_HEADER_NAME);
  const fromCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return getOrCreateSessionState(fromHeader || fromCookie);
}

export function jsonWithSession<T>(
  data: T,
  sessionState: SessionGuardrailState,
  isNewSession: boolean,
  status = 200,
): NextResponse<T> {
  const res = NextResponse.json(data, { status });
  if (isNewSession) {
    res.cookies.set({
      name: SESSION_COOKIE_NAME,
      value: sessionState.sessionId,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24,
    });
  }
  return res;
}
