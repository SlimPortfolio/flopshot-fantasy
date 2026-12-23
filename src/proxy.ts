import { clerkMiddleware } from "@clerk/nextjs/server";

// Attaches the Clerk session to every matched request. These sections require
// a signed-in user; anyone else is redirected to sign-in.
const PROTECTED_PREFIXES = ["/leagues", "/games", "/leaderboard"];

export default clerkMiddleware(async (auth, req) => {
  const { pathname } = req.nextUrl;
  if (PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    await auth.protect();
  }
});

export const config = {
  matcher: [
    // Skip Next internals and static files; run on pages and API routes.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
    // On *.vercel.app, Clerk serves its browser script through this path and the
    // middleware answers it. The first pattern skips anything ending in .js, so
    // without this line the script 404s and Clerk never loads.
    "/__clerk/(.*)",
  ],
};
