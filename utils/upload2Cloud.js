import cloudinary, { connectCloudinary } from "../config/cloudinary.js";

const uploadToCloudinary = async (file) => {
  try {
    const result = await cloudinary.uploader.upload(file.path, {
      folder: "campus-flow/issues",
      resource_type: "auto",
    });
    return {
      type: result.resource_type === "video" ? "video" : "photo",
      url: result.secure_url,
      publicId: result.public_id,
    };
  } catch (error) {
    console.log(`error while uploading to cloudinary ${error}`);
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
    console.log(`error while uploading multiple files to cloudinary ${error}`);
    throw error;
  }
};
