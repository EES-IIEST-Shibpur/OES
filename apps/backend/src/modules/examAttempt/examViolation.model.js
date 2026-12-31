import { DataTypes } from "sequelize";
import sequelize from "../../config/db.js";

export const VIOLATION_TYPES = [
  "TAB_SWITCH",
  "WINDOW_BLUR",
  "FULLSCREEN_EXIT",
  "COPY_ATTEMPT",
  "PASTE_ATTEMPT",
  "CUT_ATTEMPT",
  "RIGHT_CLICK",
  "DEVTOOLS_SHORTCUT",
  "PRINT_SCREEN",
  "MULTI_TAB",
  "SESSION_MISMATCH",
  "IP_CHANGE",
  "USER_AGENT_CHANGE",
  "OTHER",
];

const ExamViolation = sequelize.define(
  "ExamViolation",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },

    examAttemptId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    examId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    userId: {
      type: DataTypes.UUID,
      allowNull: false,
    },

    type: {
      type: DataTypes.STRING(50),
      allowNull: false,
      validate: {
        isIn: [VIOLATION_TYPES],
      },
    },

    details: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    ipAddress: {
      type: DataTypes.STRING(100),
      allowNull: true,
    },

    userAgent: {
      type: DataTypes.TEXT,
      allowNull: true,
    },

    createdAt: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW,
    },
  },
  {
    tableName: "exam_violations",
    timestamps: false,
    underscored: true,
    indexes: [
      { fields: ["exam_attempt_id"] },
      { fields: ["exam_id", "user_id"] },
      { fields: ["type"] },
    ],
  }
);

export default ExamViolation;
