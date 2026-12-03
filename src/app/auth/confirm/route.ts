
// import { NextResponse } from "next/server";
// import { createClient } from "@/lib/supabase/server";

// export async function GET(request: Request) {
//   const { searchParams, origin } = new URL(request.url);
//   const code = searchParams.get("code");
//   const isPasswordRecovery =
//     searchParams.get("next") === "/reset-password";

//   if (code) {
//     const supabase = await createClient();

//     const { error } = await supabase.auth.exchangeCodeForSession(code);

//     if (!error) {
//       return NextResponse.redirect(
//         new URL(isPasswordRecovery ? "/reset-password" : "/", origin)
//       );
//     }
//   }

//   const failure = isPasswordRecovery
//     ? "password_reset_failed"
//     : "verification_failed";

//   return NextResponse.redirect(
//     new URL(`/login?error=${failure}`, origin)
//   );
// }



import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const { searchParams, origin } = requestUrl;

  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/login";
  const isPasswordRecovery = next === "/reset-password";

  // Only allow internal redirects.
  const safeNext = next.startsWith("/") && !next.startsWith("//")
    ? next
    : "/";

  if (!code) {
    return NextResponse.redirect(
      new URL(
        `/login?error=${
          isPasswordRecovery
            ? "password_reset_failed"
            : "verification_failed"
        }`,
        origin
      )
    );
  }

  const supabase = await createClient();

  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    console.error("Auth confirmation failed:", error.message);

    return NextResponse.redirect(
      new URL(
        `/login?error=${
          isPasswordRecovery
            ? "password_reset_failed"
            : "verification_failed"
        }`,
        origin
      )
    );
  }

  return NextResponse.redirect(new URL(safeNext, origin));
}
