import cloudinary from "../config/cloudinary.js";
import { Readable } from "stream";

export const uploadSingleFile2Cloud = async (file) => {
  try {
    const result = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: "campus-flow/profile-pics",
          resource_type: "image",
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

    console.log("Cloudinary result:", result);

    return {
      url: result.secure_url,
      publicId: result.public_id,
    };
  } catch (error) {
    console.error("Cloudinary upload error:", error);
    throw error;
  }
};
