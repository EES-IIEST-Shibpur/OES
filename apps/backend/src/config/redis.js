import { createClient } from "redis";

let redisClient = null;
let isInitialized = false;

export const initializeRedis = async () => {
    if (isInitialized) {
        return redisClient;
    }

    try {
        redisClient = createClient({
            url: process.env.REDIS_URL || "redis://localhost:6379",
            socket: {
                reconnectStrategy: (retries) => Math.min(retries * 50, 500),
            },
        });

        redisClient.on("error", (err) => {
            console.error("Redis Client Error:", err);
        });

        await redisClient.connect();
        isInitialized = true;
        return redisClient;
    } catch (error) {
        console.error("Failed to initialize Redis:", error.message);
        throw error;
    }
};

export const getRedisClient = () => {
    if (!redisClient) {
        throw new Error("Redis client not initialized. Call initializeRedis first.");
    }
    return redisClient;
};

export const isRedisInitialized = () => isInitialized;

export const getBullMQConnectionOptions = () => {
    const parsed = new URL(process.env.REDIS_URL || "redis://localhost:6379");
    const options = {
        host: parsed.hostname,
        port: parsed.port ? Number(parsed.port) : 6379,
    };

    if (parsed.username) {
        options.username = decodeURIComponent(parsed.username);
    }
    if (parsed.password) {
        options.password = decodeURIComponent(parsed.password);
    }
    if (parsed.pathname && parsed.pathname.length > 1) {
        const db = Number(parsed.pathname.slice(1));
        if (!Number.isNaN(db)) {
            options.db = db;
        }
    }
    if (parsed.protocol === "rediss:") {
        options.tls = {};
    }

    return options;
};

/**
 * BullMQ polls Redis every 5 seconds per worker by default, which burns through free-tier
 * command quotas while idle. New jobs still wake a waiting worker immediately; these values only
 * control how often an idle worker re-issues its wait and looks for stalled jobs.
 */
export const LOW_USAGE_WORKER_OPTIONS = {
    drainDelay: 240, // seconds
    stalledInterval: 5 * 60 * 1000, // milliseconds
};

export const closeRedis = async () => {
    if (redisClient) {
        await redisClient.quit();
        redisClient = null;
        isInitialized = false;
        console.log("Redis connection closed");
    }
};
