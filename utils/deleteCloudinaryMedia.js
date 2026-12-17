import cloudinary from "../config/cloudinary.js";

export const deleteCloudinaryMedia = async (mediaFiles = []) => {
  for (const media of mediaFiles) {
    try {
      await cloudinary.uploader.destroy(media.publicId, {
        resource_type: media.type === "video" ? "video" : "image",
      });
    } catch (error) {
      console.error(
        `Failed to delete Cloudinary file ${media.publicId}:`,
        error,
      );
    }
  }
};
