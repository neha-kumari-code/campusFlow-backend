import mongoose from "mongoose";
import { Issue } from "../models/issueModel.js";
import { Worker } from "../models/workerModel.js";
import { issueAssignment } from "../models/issueAssignment.js";
import { Staff } from "../models/staffModel.js";

const issueAssigned = async (req, res) => {
  let session;
  try {
    const { issueId } = req.params;
    const { workerId } = req.body;

    if (!issueId || !workerId) {
      return res.status(400).json({
        success: false,
        message: "Issue ID or worker ID is missing.",
      });
    }

    // Validate IDs
    if (
      !mongoose.Types.ObjectId.isValid(issueId) ||
      !mongoose.Types.ObjectId.isValid(workerId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue or worker ID.",
      });
    }

    // Find staff
    const staff = await Staff.findOne({
      user: req.userId,
      isActive: true,
    });

    if (!staff) {
      return res.status(403).json({
        success: false,
        message: "Staff not found or inactive.",
      });
    }

    // Find issue
    const issue = await Issue.findOne({
      _id: issueId,
      location: { $in: staff.assignedLocations },
    });

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found.",
      });
    }
    if (["resolved", "closed", "rejected"].includes(issue.status)) {
      return res.status(400).json({
        success: false,
        message: "Cannot assign a worker to this issue.",
      });
    }

    // Find worker
    const worker = await Worker.findOne({
      _id: workerId,
      isActive: true,
      isAvailable: true,
    });

    if (!worker) {
      return res.status(404).json({
        success: false,
        message: "Worker not found or unavailable.",
      });
    }

    // Check existing active assignment
    const existingAssignment = await issueAssignment.findOne({
      issue: issueId,
      status: "active",
    });

    if (existingAssignment) {
      return res.status(409).json({
        success: false,
        message: "This issue already has an active worker.",
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    const assigned = new issueAssignment({
      issue: issueId,
      assignedTo: workerId,
      assignedBy: staff._id,
      status: "active",
    });

    await assigned.save({ session });

    await Issue.findByIdAndUpdate(
      issueId,
      { status: "assigned" },
      { session, runValidators: true },
    );

    await session.commitTransaction();

    return res.status(201).json({
      success: true,
      message: "Worker assigned successfully.",
      assignment: assigned,
    });
  } catch (error) {
    // Abort transaction if it is still active
    if (session?.inTransaction()) {
      await session.abortTransaction();
    }

    console.error("Worker assignment error:", error);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "This issue already has an active assignment.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};
