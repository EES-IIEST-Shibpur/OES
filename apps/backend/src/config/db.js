import { Sequelize } from "sequelize";
import { isPgSslEnabled } from "./env.js";

let sequelize = null;

export const createSequelizeInstance = () => {
    if (sequelize) {
        return sequelize;
    }

    sequelize = new Sequelize(
        process.env.PGDATABASE,
        process.env.PGUSER,
        process.env.PGPASSWORD,
        {
            host: process.env.PGHOST,
            dialect: "postgres",
            logging: false,

            dialectOptions: isPgSslEnabled
                ? {
                    ssl: {
                        require: true,
                        rejectUnauthorized: false,
                    },
                    sslmode: process.env.PGSSLMODE || "require",
                    channelBinding: process.env.PGCHANNELBINDING || "require",
                }
                : {},
        }
    );

    return sequelize;
};

export const getSequelizeInstance = () => {
    if (!sequelize) {
        throw new Error("Database not initialized. Call createSequelizeInstance first.");
    }
    return sequelize;
};

/**
 * Create database objects that sequelize.sync() does not manage:
 * - the reference-number sequences used by the Question/Exam beforeCreate hooks
 * - columns added to a table that already exists (sync() only creates missing tables)
 * Every statement is additive and safe to run on each startup.
 */
export const ensureDatabaseObjects = async (instance) => {
    const sequences = [
        { name: "question_ref_seq", table: "questions", column: "referenceNo", prefix: "Q-" },
        { name: "exam_ref_seq", table: "exams", column: "reference_no", prefix: "EX-" },
    ];

    for (const { name, table, column, prefix } of sequences) {
        const [[{ existing }]] = await instance.query(`SELECT to_regclass('${name}') AS existing;`);
        if (existing) continue;

        // Continue after the highest reference number already in use
        const [[{ next }]] = await instance.query(
            `SELECT COALESCE(MAX(SUBSTRING("${column}" FROM '^${prefix}([0-9]+)$')::bigint), 0) + 1 AS next FROM "${table}";`
        );
        await instance.query(`CREATE SEQUENCE IF NOT EXISTS ${name} START WITH ${Number(next)};`);
    }

    await instance.query(`
        ALTER TABLE "question_drafts"
            ADD COLUMN IF NOT EXISTS "final_numericalAnswer" DOUBLE PRECISION,
            ADD COLUMN IF NOT EXISTS "final_tolerance" DOUBLE PRECISION DEFAULT 0;
    `);
};

export const initializeDatabase = async () => {
    try {
        const instance = createSequelizeInstance();
        await instance.authenticate();
        await instance.sync();
        await ensureDatabaseObjects(instance);
        console.log("Database connected & synced");
        return instance;
    } catch (error) {
        console.error("Failed to initialize database:", error.message);
        throw error;
    }
};

export const closeDatabase = async () => {
    if (sequelize) {
        await sequelize.close();
        sequelize = null;
        console.log("Database connection closed");
    }
};

// For backward compatibility - create but don't connect
export default createSequelizeInstance();