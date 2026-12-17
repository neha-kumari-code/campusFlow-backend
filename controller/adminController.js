import { Staff } from "../models/staffModel";
import { User } from "../models/usersModel";
import { uploadSingleFile2Cloud } from "../utils/uploadSingleFile2Cloud.js";
import mongoose from "mongoose";
import cloudinary from "../config/cloudinary.js";

const addStaff = async (req, res) => {
  let session;
  let profileUploadPubId;
  let transactionCommitted = false;

  try {
    session = await mongoose.startSession();

    const {
      name,
      email,
      contact,
      employeeId,
      department,
      designation,
      assignedLocations,
    } = req.body;
    const profileImg = req.file;

    if (
      !name.trim() ||
      !email.trim() ||
      !contact.trim() ||
      !employeeId.trim() ||
      !designation.trim() ||
      !profileImg
    ) {
      return res.json({
        success: false,
        message: "All required fields must be provided!",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.json({
        success: false,
        message: "Email is already in use",
      });
    }

    const existingEmpId = await Staff.findOne({
      employeeId: employeeId.trim(),
    });
    if (existingEmpId) {
      return res.json({
        success: false,
        message: "Employee ID is already in use.",
      });
    }

    session.startTransaction();

    const userData = {
      name: name.trim(),
      email: normalizedEmail,
      contact: contact.trim(),
      role: "staff",
    };
    const staffData = {
      employeeId: employeeId.trim(),
      designation: designation.trim(),
    };
    if (department) {
      staffData.department = department;
    }

    if (assignedLocations) {
      staffData.assignedLocations = assignedLocations;
    }

    const upload = await uploadSingleFile2Cloud(profileImg);
    userData.profileImg = upload.url;
    profileUploadPubId = upload.publicId;
    userData.profileImgPublicId = upload.publicId;

    const newUser = new User(userData);
    await newUser.save({ session });

    const newStaff = new Staff({
      user: newUser._id,
      ...staffData,
    });
    await newStaff.save({ session });

    await session.commitTransaction();
    transactionCommitted = true;

    return res.status(201).json({
      success: true,
      message: "Staff added successfully.",
      staff: {
        id: newStaff._id,
        userId: newUser._id,
        name: newUser.name,
        email: newUser.email,
        employeeId: newStaff.employeeId,
      },
    });
  } catch (error) {
    // Abort transaction if it is still active
    if (session?.inTransaction()) {
      await session.abortTransaction();
    }

    console.error("Add staff error:", error);

    // Handle duplicate-key errors
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email or employee ID already exists.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  } finally {
    //Delete uploaded image if database operation failed
    if (profileUploadPubId && !transactionCommitted) {
      try {
        await cloudinary.uploader.destroy(profileUploadPubId);
      } catch (cleanupError) {
        console.error("Cloudinary cleanup failed:", cleanupError);
      }
    }

    if (session) {
      await session.endSession();
    }
  }
};

export { addStaff };
