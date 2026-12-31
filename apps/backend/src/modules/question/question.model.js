import { DataTypes } from "sequelize";
import sequelize from "../../config/db.js";

const Question = sequelize.define(
    "Question",
    {
        id: {
            type: DataTypes.UUID,
            defaultValue: DataTypes.UUIDV4,
            primaryKey: true,
        },

        referenceNo: {
            type: DataTypes.STRING,
            unique: true,
            allowNull: true,
        },

        statement: {
            type: DataTypes.TEXT,
            allowNull: false,
        },

        questionType: {
            type: DataTypes.ENUM(
                "SINGLE_CORRECT",
                "MULTIPLE_CORRECT",
                "NUMERICAL"
            ),
            allowNull: false,
        },

        domain: {
            type: DataTypes.STRING,
            allowNull: false,
        },

        marks: {
            type: DataTypes.INTEGER,
            defaultValue: 1,
        },

        negativeMarks: {
            type: DataTypes.FLOAT,
            defaultValue: 0,
        },

        difficulty: {
            type: DataTypes.ENUM("EASY", "MEDIUM", "HARD"),
            defaultValue: "MEDIUM",
        },

        imageUrls: {
            type: DataTypes.ARRAY(DataTypes.TEXT),
            allowNull: false,
            defaultValue: [],
        },
    },
    {
        tableName: "questions",
        timestamps: true,
        hooks: {
            beforeCreate: async (question, options) => {
                if (!question.referenceNo) {
                    const [rows] = await sequelize.query(
                        "SELECT nextval('question_ref_seq') AS num;",
                        { transaction: options.transaction }
                    );
                    const num = String(rows[0].num).padStart(5, "0");
                    question.referenceNo = `Q-${num}`;
                }
            },
        },
    }
);

export default Question;