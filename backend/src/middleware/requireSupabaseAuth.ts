
import type { Request, Response, NextFunction } from "express";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email?: string;
      };
    }
  }
}

export async function requireSupabaseAuth(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const authorization = req.headers.authorization;

    if (!authorization?.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "Authentication required.",
      });
    }

    const accessToken = authorization.slice(7).trim();

    if (!accessToken) {
      return res.status(401).json({
        success: false,
        message: "Invalid access token.",
      });
    }

    const supabaseUrl = process.env.SUPABASE_URL;
    const supabaseKey =
      process.env.SUPABASE_ANON_KEY ||
      process.env.SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !supabaseKey) {
      console.error("Missing Supabase authentication environment variables.");

      return res.status(500).json({
        success: false,
        message: "Authentication service is not configured.",
      });
    }

    const authResponse = await fetch(
      `${supabaseUrl.replace(/\/+$/, "")}/auth/v1/user`,
      {
        method: "GET",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${accessToken}`,
        },
      }
    );

    if (!authResponse.ok) {
      return res.status(401).json({
        success: false,
        message: "Your session is invalid or expired. Please sign in again.",
      });
    }

    const authenticatedUser = await authResponse.json();

    if (!authenticatedUser?.id) {
      return res.status(401).json({
        success: false,
        message: "Unable to verify your account.",
      });
    }

    req.user = {
      id: authenticatedUser.id,
      email: authenticatedUser.email,
    };

    next();
  } catch (error) {
    console.error("Supabase authentication error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to authenticate your request.",
    });
  }
}

