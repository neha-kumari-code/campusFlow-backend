import { Staff } from "../models/staffModel.js";
import { User } from "../models/usersModel.js";
import { uploadSingleFile2Cloud } from "../utils/uploadSingleFile2Cloud.js";
import mongoose from "mongoose";
import cloudinary from "../config/cloudinary.js";
import { Worker } from "../models/workersModel.js";
import { Hostel } from "../models/hostelModel.js";
import { Department } from "../models/departmentModel.js";
import { Location } from "../models/locationModel.js";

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
      !department.trim() ||
      !designation.trim() ||
      !assignedLocations ||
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
      department: department.trim(),
      assignedLocations: assignedLocations,
    };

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

const addWorker = async (req, res) => {
  let session;
  let profileUploadPubId;
  let transactionCommitted = false;

  try {
    const { name, email, contact, workCategory } = req.body;
    const profileImg = req.file;

    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof contact !== "string" ||
      typeof workCategory !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !contact.trim() ||
      !workCategory.trim() ||
      !profileImg
    ) {
      return res.status(400).json({
        success: false,
        message: "All required fields must be provided!",
      });
    }

    const allowedWorkCategories = [
      "electrician",
      "plumber",
      "carpenter",
      "cleaner",
      "network",
      "other",
    ];

    const normalizedCategory = workCategory.trim().toLowerCase();

    if (!allowedWorkCategories.includes(normalizedCategory)) {
      return res.status(400).json({
        success: false,
        message: "Invalid work category.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingEmail = await User.findOne({ email: normalizedEmail });
    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "Email is already in use",
      });
    }

    const userData = {
      name: name.trim(),
      email: normalizedEmail,
      contact: contact.trim(),
      role: "worker",
    };
    const workerData = {
      workCategory: normalizedCategory,
    };

    const upload = await uploadSingleFile2Cloud(profileImg);
    userData.profileImg = upload.url;
    profileUploadPubId = upload.publicId;
    userData.profileImgPublicId = upload.publicId;

    session = await mongoose.startSession();
    session.startTransaction();

    const newUser = new User(userData);
    await newUser.save({ session });

    const newWorker = new Worker({
      user: newUser._id,
      ...workerData,
    });
    await newWorker.save({ session });

    await session.commitTransaction();
    transactionCommitted = true;

    return res.status(201).json({
      success: true,
      message: "worker added successfully.",
      worker: {
        id: newWorker._id,
        userId: newUser._id,
        name: newUser.name,
        email: newUser.email,
      },
    });
  } catch (error) {
    // Abort transaction if it is still active
    if (session?.inTransaction()) {
      await session.abortTransaction();
    }

    console.error("Add worker error:", error);

    // Handle duplicate-key errors
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email already exists.",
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

const viewAllUnassignedIssues = async (req, res) => {
  try {
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = 5;
    const skip = (page - 1) * limit;

    const [issues, totalIssues] = await Promise.all([
      Issue.find({ status: "reported" })
        .limit(limit)
        .skip(skip)
        .sort({ createdAt: -1 })
        .populate("location", "name type")
        .populate("createdBy"),

      Issue.countDocuments({ status: "reported" }),
    ]);

    return res.json({
      success: true,
      issues,
      currentPage: page,
      totalIssues,
      hasMore: skip + issues.length < totalIssues,
    });
  } catch (error) {
    console.error("Error while fetching my issues:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const addHostel = async (req, res) => {
  try {
    const { name, gender } = req.body;
    if (!name || !gender) {
      return res.status(400).json({
        success: true,
        message: "Hostel name and the gender is not provided",
      });
    }

    await Hostel.create({
      name: name.trim(),
      gender: gender.trim().toUpperCase(),
    });

    return res.status(200).json({
      success: true,
      message: "Hostel created",
    });
  } catch (error) {
    return res.json({
      success: false,
      message: error?.message || "Internal server error",
    });
  }
};

const addDepartment = async (req, res) => {
  try {
    const { name } = req.body;
    if (!name) {
      return res.status(400).json({
        success: true,
        message: "Department name is not provided",
      });
    }

    await Department.create({
      name: name.trim(),
    });

    return res.status(200).json({
      success: true,
      message: "Department created",
    });
  } catch (error) {
    return res.json({
      success: false,
      message: error?.message || "Internal server error",
    });
  }
};

const addLocations = async (req, res) => {
  try {
    const { name, type, visibility, target } = req.body;

    await Location.create({
      name: name.trim(),
      type: type.trim().toUpperCase(),
      visibility: visibility.trim().toUpperCase(),
      target,
    });
    return res.json({
      success: true,
      message: "location created!",
    });
  } catch (error) {
    return res.json({
      success: false,
      error,
    });
  }
};
export {
  addStaff,
  addWorker,
  viewAllUnassignedIssues,
  addDepartment,
  addHostel,
  addLocations,
};
