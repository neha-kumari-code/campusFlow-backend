import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";

const uploadToCloudinary = async (file) => {
  try {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "campus-flow/issues",
          resource_type: "auto",
        },
        (error, result) => {
          if (error) {
            reject(error);
          } else {
            resolve(result);
          }
        },
      );

      Readable.from(file.buffer).pipe(stream);
    });

    return {
      type: result.resource_type === "video" ? "video" : "photo",
      url: result.secure_url,
      publicId: result.public_id,
    };
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    throw error;
  }
};

export const uploadMultiFilesToCloud = async (files) => {
  try {
    const result = await Promise.all(
      files.map((file) => uploadToCloudinary(file)),
    );

    return result;
  } catch (error) {
    console.error("Multiple files upload error:", error);
    throw error;
  }
};
