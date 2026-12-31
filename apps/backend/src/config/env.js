import dotenv from "dotenv";

dotenv.config();

const rawEnv = (process.env.APP_ENV || process.env.NODE_ENV || "development").toLowerCase();

export const APP_ENV = rawEnv === "production" ? "production" : "development";
export const isProduction = APP_ENV === "production";

export const FRONTEND_URL = (
    isProduction
        ? process.env.PROD_FRONTEND_URL || process.env.FRONTEND_URL || "https://apticrack.eesiiests.in"
        : process.env.DEV_FRONTEND_URL || "http://localhost:3000"
).replace(/\/+$/, "");

export const ADMIN_URL = (
    isProduction
        ? process.env.PROD_ADMIN_URL || process.env.ADMIN_URL || "https://admin.apticrack.eesiiests.in"
        : process.env.DEV_ADMIN_URL || "http://localhost:3001"
).replace(/\/+$/, "");

// Enable PostgreSQL SSL whenever explicitly requested (e.g. cloud Neon/Supabase DBs in dev) or in production
export const isPgSslEnabled =
    process.env.PG_SSL === "true" ||
    process.env.PGSSLMODE === "require" ||
    (isProduction && process.env.PG_SSL !== "false");

export const getCookieOptions = ({ includeMaxAge = true } = {}) => {
    const options = {
        httpOnly: true,
        secure: isProduction,
        sameSite: isProduction ? "none" : "lax",
        path: "/",
    };

    if (includeMaxAge) {
        options.maxAge = 7 * 24 * 60 * 60 * 1000; // 7 days
    }

    if (isProduction && process.env.COOKIE_DOMAIN) {
        options.domain = process.env.COOKIE_DOMAIN;
    }

    return options;
};
