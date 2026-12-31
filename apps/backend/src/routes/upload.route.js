import express from "express";
import multer from "multer";
import { requireAuth, requireEmailVerified } from "../middlewares/auth.middleware.js";
import requireRole from "../middlewares/role.middleware.js";
import { uploadQuestionImage } from "../services/imageUpload.service.js";

const router = express.Router();

const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
        fileSize: 5 * 1024 * 1024, // 5 MB max per image
    },
    fileFilter: (req, file, cb) => {
        if (!file.mimetype || !file.mimetype.startsWith("image/")) {
            return cb(new Error("Only image files (PNG, JPG, WebP, GIF) are allowed."));
        }
        cb(null, true);
    },
});

router.use(requireAuth);
router.use(requireEmailVerified);
router.use(requireRole("ADMIN"));

/**
 * POST /api/upload/image
 * Multipart upload with field name "image"
 */
router.post("/image", (req, res) => {
    upload.single("image")(req, res, async (err) => {
        if (err) {
            return res.status(400).json({
                success: false,
                message: err.message || "Invalid image upload.",
            });
        }

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No image file provided.",
            });
        }

        try {
            const uploaded = await uploadQuestionImage(req.file.buffer);
            return res.status(201).json({
                success: true,
                message: "Image uploaded successfully.",
                data: uploaded,
            });
        } catch (error) {
            console.error("[Image Upload Error]", error.message);
            return res.status(500).json({
                success: false,
                message: "Failed to upload image.",
                error: error.message,
            });
        }
    });
});

export default router;
