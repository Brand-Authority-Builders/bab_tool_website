
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => {
            request.cookies.set(name, value);
          });

          supabaseResponse = NextResponse.next({ request });

          cookiesToSet.forEach(({ name, value, options }) => {
            supabaseResponse.cookies.set(name, value, options);
          });
        },
      },
    }
  );

  // Check the current user's authentication
  const { data, error } = await supabase.auth.getClaims();

  const isAuthenticated = !!data && !error;

  const pathname = request.nextUrl.pathname;

  // Login and signup pages
  const isAuthPage =
    pathname === "/login" || pathname === "/signup";

  // Email verification callback
  const isAuthCallback = pathname === "/auth/confirm";

  // Redirect unauthenticated users to login
  if (!isAuthenticated && !isAuthPage && !isAuthCallback) {
    const url = request.nextUrl.clone();

    url.pathname = "/login";
    url.search = "";

    return NextResponse.redirect(url);
  }

  // Redirect authenticated users away from login/signup
  if (isAuthenticated && isAuthPage) {
    const url = request.nextUrl.clone();

    url.pathname = "/";
    url.search = "";

    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
