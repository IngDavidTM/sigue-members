import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { safeNextPath } from "@/lib/auth/next-path";
import { hardenAuthCookieOptions } from "@/lib/supabase/cookies";

export async function updateSession(request: NextRequest) {
    if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
        if (request.nextUrl.pathname.startsWith("/api/")) {
            return NextResponse.json(
                { error: "El servicio de autenticación no está configurado." },
                { status: 503 },
            );
        }
        if (
            request.nextUrl.pathname.startsWith("/login") ||
            request.nextUrl.pathname.startsWith("/register") ||
            request.nextUrl.pathname.startsWith("/forgot-password") ||
            request.nextUrl.pathname.startsWith("/auth") ||
            request.nextUrl.pathname.startsWith("/invitacion")
        ) {
            return NextResponse.next({ request });
        }
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        url.searchParams.set("error", "auth-not-configured");
        return NextResponse.redirect(url);
    }

    let supabaseResponse = NextResponse.next({
        request,
    });

    const supabase = createServerClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
            cookies: {
                getAll() {
                    return request.cookies.getAll();
                },
                setAll(cookiesToSet) {
                    cookiesToSet.forEach(({ name, value }) =>
                        request.cookies.set(name, value)
                    );
                    supabaseResponse = NextResponse.next({
                        request,
                    });
                    cookiesToSet.forEach(({ name, value, options }) =>
                        supabaseResponse.cookies.set(name, value, hardenAuthCookieOptions(options))
                    );
                },
            },
        }
    );

    // Do not run code between createServerClient and
    // supabase.auth.getUser(). A simple mistake could make it very hard to
    // debug issues with users being randomly logged out.

    // IMPORTANT: DO NOT REMOVE auth.getUser()
    // Without this, the user's session will not be refreshed and they
    // could be randomly logged out.
    const {
        data: { user },
    } = await supabase.auth.getUser();

    if (
        !user &&
        !request.nextUrl.pathname.startsWith("/login") &&
        !request.nextUrl.pathname.startsWith("/register") &&
        !request.nextUrl.pathname.startsWith("/forgot-password") &&
        !request.nextUrl.pathname.startsWith("/auth") &&
        !request.nextUrl.pathname.startsWith("/invitacion")
    ) {
        // API callers get a 401 instead of an HTML redirect to the login page.
        if (request.nextUrl.pathname.startsWith("/api/")) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        // No user session, redirect to login page. Member pages come back after signing in.
        const url = request.nextUrl.clone();
        url.pathname = "/login";
        url.search = "";
        const next = safeNextPath(`${request.nextUrl.pathname}${request.nextUrl.search}`);
        if (next) url.searchParams.set("next", next);
        return NextResponse.redirect(url);
    }

    // IMPORTANT: You *must* return the supabaseResponse object as is.
    // If you're creating a new response object with NextResponse.next(),
    // make sure to:
    // 1. Pass the request in it, like so:
    //    const myNewResponse = NextResponse.next({ request })
    // 2. Copy over the cookies, like so:
    //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
    // 3. Change the myNewResponse object to fit your needs, but avoid
    //    changing the cookies!
    // 4. Finally:
    //    return myNewResponse
    // If this is not done, you may be causing the browser and server to go
    // out of sync and terminate the user's session prematurely!

    return supabaseResponse;
}
