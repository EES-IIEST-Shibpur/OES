import express from "express";
import { isProduction } from "./config/env.js";
import apiRoutes from "./routes/index.js";
import cookieParser from "cookie-parser";
import { accessLogger } from "./middlewares/apiLogger.middleware.js";
import { corsMiddleware } from "./middlewares/cors.middleware.js";

const app = express();

if (isProduction) {
    app.set("trust proxy", 1);
}

app.use(corsMiddleware)
app.use(express.json());
app.use(cookieParser());
app.use(accessLogger);

app.use("/api", apiRoutes);

// Return JSON (not Express' default HTML page) for malformed bodies, oversized uploads and unexpected errors
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);

    const status =
        err.code === "LIMIT_FILE_SIZE" ? 413 : err.name === "MulterError" ? 400 : err.status || 500;

    if (status >= 500) console.error("Unhandled error:", err);

    return res.status(status).json({
        success: false,
        message: status >= 500 ? "Internal server error" : err.message,
    });
});

export default app;