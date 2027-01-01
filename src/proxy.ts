import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifyToken } from "@/lib/auth/token";

// Fast first check only. Pages, actions and the file route each verify the user against the database.
export async function proxy(request: NextRequest) {
  // Server Actions check the user themselves and return a proper "session ended" error.
  // Redirecting them here would only surface as an unexplained failure in the open form.
  if (request.method === "POST" && request.headers.has("next-action")) return NextResponse.next();
  const userId = await verifyToken(request.cookies.get(SESSION_COOKIE)?.value);
  return userId ? NextResponse.next() : NextResponse.redirect(new URL("/login", request.url));
}

export const config = {
  matcher: ["/dashboard/:path*", "/expenses/:path*", "/apartments/:path*", "/issues/:path*", "/suggestions/:path*", "/settings/:path*", "/admin/:path*"],
};
