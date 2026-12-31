import { DataTypes } from "sequelize";
import sequelize from "../../config/db.js";

const ExamAttempt = sequelize.define(
  "ExamAttempt",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    examId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    startedAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },

    submittedAt: {
      type: DataTypes.DATE,
      allowNull: true,
    },

    status: {
      type: DataTypes.ENUM(
        "IN_PROGRESS",
        "SUBMITTED",
        "AUTO_SUBMITTED",
        "DISQUALIFIED"
      ),
      allowNull: false,
      defaultValue: "IN_PROGRESS",
    },

    score: {
      type: DataTypes.FLOAT,
      allowNull: true,
    },

    sessionId: {
      type: DataTypes.STRING,
      allowNull: true,
    },

    violationCount: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },

    isFlagged: {
      type: DataTypes.BOOLEAN,
      allowNull: false,
      defaultValue: false,
    },

    startIp: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },

    lastIp: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },

    startUserAgent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    lastUserAgent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    extraTimeMinutes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0,
    },

    disqualificationReason: {
      type: DataTypes.TEXT,
      allowNull: true,
    },
  },
  {
    tableName: "exam_attempts",
    timestamps: false,
    underscored: true,
    indexes: [
      {
        unique: true,
        fields: ["exam_id", "user_id"], // prevents multiple attempts
      },
    ],
  }
);

export default ExamAttempt;