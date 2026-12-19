import mongoose from "mongoose";
import { Issue } from "../models/issueModel.js";
import { Worker } from "../models/workerModel.js";
import { issueAssignment } from "../models/issueAssignment.js";
import { Staff } from "../models/staffModel.js";
import { Notification } from "../models/notificationsModel.js";

const issueAssignment = async (req, res) => {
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

const issueReassignment = async (req, res) => {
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

    session = await mongoose.startSession();
    session.startTransaction();

    const previousAssignment = await issueAssignment.findOneAndUpdate(
      {
        issue: issueId,
        status: "active",
      },
      {
        status: "reassigned",
      },
      {
        session,
        new: true,
      },
    );

    if (!previousAssignment) {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message: "No active assignment found for this issue.",
      });
    }

    if (previousAssignment.assignedTo.equals(worker._id)) {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message: "This worker is already assigned to this issue.",
      });
    }

    const reAssigned = new issueAssignment({
      issue: issueId,
      assignedTo: workerId,
      assignedBy: staff._id,
      status: "active",
    });

    await assigned.save({ session });

    await session.commitTransaction();

    return res.status(201).json({
      success: true,
      message: "Worker reassigned successfully.",
      assignment: reAssigned,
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

const updateIssueStatus = async (req, res) => {
  let session;
  try {
    const { issueId } = req.params;
    const userId = req.userId;
    let { status } = req.body;

    const allowedStatuses = [
      "being_reviewed",
      "in_progress",
      "resolved",
      "rejected",
    ];

    if (
      typeof status !== "string" ||
      !allowedStatuses.includes(status.trim().toLowerCase())
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue status.",
      });
    }

    status = status.trim().toLowerCase();

    // validate issue id
    if (!mongoose.Types.ObjectId.isValid(issueId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid issue ID.",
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
    const allowedTransitions = {
      reported: ["being_reviewed", "rejected"],
      being_reviewed: ["rejected", "assigned"],
      assigned: ["in_progress"],
      in_progress: ["resolved"],
      resolved: [],
      closed: [],
      rejected: [],
      reopened: ["being_reviewed"],
    };

    if (!allowedTransitions[issue.status]?.includes(status)) {
      return res.status(400).json({
        success: false,
        message: `Cannot change status from ${issue.status} to ${status}.`,
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    if (status === "in_progress") {
      const assignment = await issueAssignment
        .findOne({
          issue: issueId,
          status: "active",
        })
        .session(session);

      if (!assignment) {
        return res.status(400).json({
          success: false,
          message: "Assign a worker before starting the work.",
        });
      }
    }

    if (status === "resolved") {
      const completedAssignment = await issueAssignment.findOneAndUpdate(
        {
          issue: issueId,
          status: "active",
        },
        {
          status: "completed",
        },
        { new: true, session },
      );

      if (!completedAssignment) {
        await session.abortTransaction();
        return res.status(400).json({
          success: false,
          message: "No active worker assignment found.",
        });
      }
    }

    await Issue.findByIdAndUpdate(
      issueId,
      { status },
      { new: true, session, runValidators: true },
    );

    const notify = new Notification({
      sender: userId,
      recipient: issue.createdBy,
      type: STATUS_CHANGED,
      message: `Your issue status has been changed to ${status}.`,
    });

    await notify.save({ session });

    await session.commitTransaction();

    return res.status(200).json({
      success: true,
      message: "status updated",
    });
  } catch (error) {
    console.error("Update issue status error:", error);
    if (session?.inTransaction()) {
      await session.abortTransaction();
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
