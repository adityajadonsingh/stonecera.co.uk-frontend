
// FILE: frontend/src/app/api/auth/me/route.ts

import { NextRequest, NextResponse } from "next/server";

function isRecord(value: unknown): value is Record<string, unknown> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value)
  );
}

export async function GET(req: NextRequest): Promise<NextResponse> {
  const STRAPI = process.env.STRAPI_API_URL;
  const token = req.cookies.get("token")?.value;

  // Not logged in: this is a normal state, not an API error.
  if (!token) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  if (!STRAPI) {
    console.error("[auth/me] STRAPI_API_URL is not configured");
    return NextResponse.json(
      { user: null, error: "Server configuration error" },
      { status: 500 }
    );
  }

  try {
    const upstream = await fetch(
      `${STRAPI.replace(/\/$/, "")}/api/user-details/redis`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        cache: "no-store",
      }
    );

    // Token expired or invalid: clear the cookie and return logged-out state.
    if (upstream.status === 401) {
      const response = NextResponse.json(
        { user: null },
        { status: 200 }
      );

      response.cookies.set("token", "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 0,
      });

      return response;
    }

    const contentType = upstream.headers.get("content-type") ?? "";

    if (!contentType.includes("application/json")) {
      console.error(
        "[auth/me] Strapi returned a non-JSON response:",
        upstream.status
      );

      return NextResponse.json(
        { user: null, error: "Invalid response from authentication server" },
        { status: 502 }
      );
    }

    const data: unknown = await upstream.json();

    if (!upstream.ok) {
      console.error("[auth/me] Strapi request failed:", upstream.status);

      return NextResponse.json(
        { user: null, error: "Authentication request failed" },
        { status: upstream.status }
      );
    }

    if (!isRecord(data)) {
      return NextResponse.json(
        { user: null, error: "Invalid user response" },
        { status: 502 }
      );
    }

    return NextResponse.json(data, { status: 200 });
  } catch (error: unknown) {
    console.error("[auth/me] ERROR:", error);

    return NextResponse.json(
      { user: null, error: "Unable to verify authentication" },
      { status: 500 }
    );
  }
}
