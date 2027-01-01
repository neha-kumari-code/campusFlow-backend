import { User } from "../models/usersModel.js";
import { Issue } from "../models/issuesModel.js";
import { uploadMultiFilesToCloud } from "../utils/upload2Cloud.js";
import { Vote } from "../models/votesModel.js";
import { deleteCloudinaryMedia } from "../utils/deleteCloudinaryMedia.js";
import { Location } from "../models/locationModel.js";
import { getVisibilityFilter } from "../utils/filteration.js";
import { Comment } from "../models/commentsModel.js";
import { uploadSingleFile2Cloud } from "../utils/uploadSingleFile2Cloud.js";
import { Student } from "../models/studentModel.js";
import { Notification } from "../models/notificationsModel.js";
import { issueAssignment } from "../models/issueAssignment.js";
import { Staff } from "../models/staffModel.js";

const completeProfile = async (req, res) => {
  let uploadedPublicId;

  try {
    const userId = req.userId;
    const user = await User.findById(userId);

    if (!user || user.role !== "student") {
      return res.status(403).json({
        success: false,
        message: "Student access denied",
      });
    }

    if (user.isProfileComplete) {
      return res.status(409).json({
        success: false,
        message: "Profile is already complete",
      });
    }

    const { rollNumber, branch, hostel, year, contact, gender } = req.body;

    if (
      !rollNumber?.trim() ||
      !branch?.trim() ||
      !hostel ||
      !year ||
      !contact?.trim() ||
      !gender
    ) {
      return res.status(400).json({
        success: false,
        message: "All fields are required",
      });
    }

    const img = req.file;

    if (img && !["image/jpeg", "image/png"].includes(img.mimetype)) {
      return res.status(400).json({
        success: false,
        message: "Only JPEG and PNG images are allowed",
      });
    }
    const userUpdates = {
      contact: contact.trim(),
      isProfileComplete: true,
    };

    if (img) {
      const upload = await uploadSingleFile2Cloud(img);
      console.log("ipload", upload);
      uploadedPublicId = upload.publicId;

      userUpdates.profileImg = upload.url;
      userUpdates.profileImgPublicId = upload.publicId;
    }

    const student = await Student.create({
      user: userId,
      rollNumber: rollNumber.trim(),
      department: branch.trim(),
      hostel,
      year,
      gender: gender.toUpperCase(),
    });

    await User.findByIdAndUpdate(userId, userUpdates);

    return res.status(201).json({
      success: true,
      message: "Profile completed successfully",
      student,
    });
  } catch (error) {
    console.error("Error while completing profile:", error);

    if (uploadedPublicId) {
      try {
        await cloudinary.uploader.destroy(uploadedPublicId);
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed:", cleanupError);
      }
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Roll number or student profile already exists",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const updateProfile = async (req, res) => {
  let newProfileImgPublicId;
  try {
    const userId = req.userId;
    const [stu, user] = await Promise.all([
      Student.findOne({ user: userId }),
      User.findById(userId),
    ]);

    if (!stu || !user || user.role !== "student") {
      return res.status(404).json({
        success: false,
        message: "Student profile not found",
      });
    }
    const { contact, hostelId } = req.body;
    const profileImg = req.file;
    let userUpdates = {};
    let studentUpdates = {};
    if (contact !== undefined) {
      if (typeof contact !== "string" || !contact.trim()) {
        return res.status(400).json({
          success: false,
          message: "Contact cannot be empty",
        });
      }

      userUpdates.contact = contact.trim();
    }
    if (hostelId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(hostelId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid hostel ID",
        });
      }
      const isHostelExist = await Hostel.findOne({
        _id: hostelId,
        gender: stu.gender,
      });
      if (!isHostelExist) {
        return res.json({
          success: false,
          message: "please select a valid hostel",
        });
      }
      studentUpdates.hostel = hostelId;
    }

    if (
      Object.keys(userUpdates).length === 0 &&
      Object.keys(studentUpdates).length === 0 &&
      !profileImg
    ) {
      return res.status(400).json({
        success: false,
        message: "no any field are provided to update",
      });
    }

    if (profileImg) {
      if (!["image/jpeg", "image/png"].includes(profileImg.mimetype)) {
        return res.status(400).json({
          success: false,
          message: "Only JPEG and PNG images are allowed",
        });
      }

      const upload = await uploadSingleFile2Cloud(profileImg);

      newProfileImgPublicId = upload.publicId;

      userUpdates.profileImg = upload.url;
      userUpdates.profileImgPublicId = upload.publicId;
    }

    const [updatedUser, updatedStudent] = await Promise.all([
      Object.keys(userUpdates).length
        ? User.findByIdAndUpdate(userId, userUpdates, {
            new: true,
            runValidators: true,
          })
        : Promise.resolve(user),

      Object.keys(studentUpdates).length
        ? Student.findByIdAndUpdate(stu._id, studentUpdates, {
            new: true,
            runValidators: true,
          })
        : Promise.resolve(stu),
    ]);

    if (
      profileImg &&
      user.profileImgPublicId &&
      user.profileImgPublicId !== newProfileImgPublicId
    ) {
      try {
        await cloudinary.uploader.destroy(user.profileImgPublicId);
      } catch (cleanupError) {
        console.error("Old profile image cleanup failed:", cleanupError);
      }
    }
    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      profile: {
        contact: updatedUser.contact,
        profileImg: updatedUser.profileImg,
        hostel: updatedStudent.hostel,
      },
    });
  } catch (error) {
    console.error("Error while completing profile:", error);

    if (newProfileImgPublicId) {
      try {
        await cloudinary.uploader.destroy(newProfileImgPublicId);
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed:", cleanupError);
      }
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const viewProfile = async (req, res) => {
  try {
    const userId = req.userId;
    const [student, user] = await Promise.all([
      Student.findOne({ user: userId })
        .select("rollNumber branch year hostel")
        .populate("hostel", "name"),
      User.findById(userId).select(
        "name email profileImg contact role isProfileComplete",
      ),
    ]);

    if (!user || user.role !== "student") {
      return res.json({
        success: false,
        message: "student not found",
      });
    }

    return res.json({
      success: true,
      message: "details fetched successfully",
      profileComplete: user.isProfileComplete,

      name: user.name,
      email: user.email,
      profileImg: user.profileImg,
      contact: user.contact,

      rollNumber: student?.rollNumber || null,
      branch: student?.branch || null,
      year: student?.year || null,
      hostel: student?.hostel?.name || null,
    });
  } catch (error) {
    console.error("Error while fetching profile:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const getAllowableLocations = async (req, res) => {
  try {
    const userId = req.userId;
    console.log(userId);
    const student = await Student.findOne({ user: userId });
    if (!student) {
      throw new Error("student not found");
    }
    const locations = await Location.find(getVisibilityFilter(student));
    console.log("locations:", locations);
    return res.status(200).json({
      success: true,
      locations,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      error,
    });
  }
};

export { completeProfile, updateProfile, viewProfile, getAllowableLocations };
