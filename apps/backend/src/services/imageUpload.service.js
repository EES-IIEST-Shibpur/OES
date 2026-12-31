import { v2 as cloudinary } from "cloudinary";

let isConfigured = false;

const configureCloudinary = () => {
    if (isConfigured) return;

    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
        throw new Error(
            "Cloudinary credentials are missing. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in .env."
        );
    }

    cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
    });

    isConfigured = true;
};

/**
 * Upload an image buffer directly to Cloudinary
 * @param {Buffer} buffer
 * @param {Object} options
 * @returns {Promise<{ url: string, publicId: string, width: number, height: number, bytes: number }>}
 */
export const uploadQuestionImage = (buffer, { folder = "apticrack/questions" } = {}) => {
    configureCloudinary();

    return new Promise((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
            {
                folder,
                resource_type: "image",
            },
            (error, result) => {
                if (error) return reject(error);
                resolve({
                    url: result.secure_url,
                    publicId: result.public_id,
                    width: result.width,
                    height: result.height,
                    bytes: result.bytes,
                });
            }
        );

        stream.end(buffer);
    });
};

export const deleteQuestionImage = async (publicId) => {
    if (!publicId) return null;
    configureCloudinary();
    return cloudinary.uploader.destroy(publicId, { resource_type: "image" });
};
