import cloudinary from "../config/cloudinary.js";

export const uploadSingleFile2Cloud = async (file) => {
  try {
    const result = await cloudinary.uploader.upload(file.path, {
      folder: "campus-flow/profile-pics",
      resource_type: "auto",
    });
    return {
      url: result.secure_url,
      publicId: result.public_id,
    };
  } catch (error) {
    console.log(`error while uploading to cloudinary ${error}`);
    throw error;
  }
};
