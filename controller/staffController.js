import mongoose from "mongoose";
import { Issue } from "../models/issueModel.js";
import { Worker } from "../models/workerModel.js";
import { issueAssignment } from "../models/issueAssignment.js";
import { Staff } from "../models/staffModel.js";
import { Notification } from "../models/notificationsModel.js";
import { IssueActivity } from "../models/issueActivityModel.js";

const assignWorkerToIssue = async (req, res) => {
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

    session = await mongoose.startSession();
    session.startTransaction();

    // Find staff
    const staff = await Staff.findOne({
      user: req.userId,
      isActive: true,
    }).session(session);

    if (!staff) {
      await session.abortTransaction();
      return res.status(403).json({
        success: false,
        message: "Staff not found or inactive.",
      });
    }

    // Find issue
    const issue = await Issue.findOne({
      _id: issueId,
      location: { $in: staff.assignedLocations },
    }).session(session);

    if (!issue) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Issue not found.",
      });
    }
    if (issue.status !== "being_reviewed") {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message: "Only issues under review can be assigned to a worker.",
      });
    }

    // Find worker
    const worker = await Worker.findOne({
      _id: workerId,
      isActive: true,
      isAvailable: true,
    }).session(session);

    if (!worker) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Worker not found or unavailable.",
      });
    }

    // Check existing active assignment
    const existingAssignment = await issueAssignment
      .findOne({
        issue: issueId,
        status: "active",
      })
      .session(session);

    if (existingAssignment) {
      await session.abortTransaction();
      return res.status(409).json({
        success: false,
        message: "This issue already has an active worker.",
      });
    }

    const assigned = new issueAssignment({
      issue: issueId,
      assignedTo: worker._id,
      assignedBy: staff._id,
      status: "active",
    });

    await assigned.save({ session });

    await IssueActivity.create(
      [
        {
          issue: issueId,
          performedBy: req.userId,
          action: "WORKER_ASSIGNED",
          description: "A worker was assigned to this issue.",
          metadata: {
            workerId: worker._id,
            assignedBy: staff._id,
          },
        },
      ],
      { session },
    );

    const updatedIssue = await Issue.findOneAndUpdate(
      {
        _id: issueId,
        location: { $in: staff.assignedLocations },
        status: "being_reviewed",
      },
      { status: "assigned" },
      { new: true, session, runValidators: true },
    );

    if (!updatedIssue) {
      await session.abortTransaction();

      return res.status(409).json({
        success: false,
        message: "Issue status changed. Please refresh and try again.",
      });
    }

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

    session = await mongoose.startSession();
    session.startTransaction();

    // Find staff
    const staff = await Staff.findOne({
      user: req.userId,
      isActive: true,
    }).session(session);

    if (!staff) {
      await session.abortTransaction();
      return res.status(403).json({
        success: false,
        message: "Staff not found or inactive.",
      });
    }

    // Find issue
    const issue = await Issue.findOne({
      _id: issueId,
      location: { $in: staff.assignedLocations },
    }).session(session);

    if (!issue) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Issue not found.",
      });
    }
    const reassignableStatuses = ["assigned", "in_progress"];

    if (!reassignableStatuses.includes(issue.status)) {
      await session.abortTransaction();

      return res.status(400).json({
        success: false,
        message: "Worker cannot be reassigned in the current issue status.",
      });
    }

    // Find worker
    const worker = await Worker.findOne({
      _id: workerId,
      isActive: true,
      isAvailable: true,
    }).session(session);

    if (!worker) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Worker not found or unavailable.",
      });
    }

    const activeAssignment = await issueAssignment
      .findOne({
        issue: issueId,
        status: "active",
      })
      .session(session);

    if (!activeAssignment) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "No active assignment found for this issue.",
      });
    }

    if (activeAssignment.assignedTo.equals(worker._id)) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "This worker is already assigned to this issue.",
      });
    }

    const previousAssignment = await issueAssignment.findOneAndUpdate(
      {
        _id: activeAssignment._id,
        status: "active",
      },
      { status: "reassigned" },
      { session, new: true },
    );
    if (!previousAssignment) {
      await session.abortTransaction();

      return res.status(409).json({
        success: false,
        message: "Assignment changed. Please refresh and try again.",
      });
    }

    const reAssigned = new issueAssignment({
      issue: issueId,
      assignedTo: workerId,
      assignedBy: staff._id,
      status: "active",
    });

    await reAssigned.save({ session });

    await IssueActivity.create(
      [
        {
          issue: issueId,
          performedBy: req.userId,
          action: "WORKER_REASSIGNED",
          description: "Worker reassigned to this issue.",
          metadata: {
            previousWorkerId: previousAssignment.assignedTo,
            newWorkerId: worker._id,
            assignedBy: staff._id,
          },
        },
      ],
      { session },
    );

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

    session = await mongoose.startSession();
    session.startTransaction();

    const issue = await Issue.findOne({
      _id: issueId,
      location: { $in: staff.assignedLocations },
    }).session(session);

    if (!issue) {
      await session.abortTransaction();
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

    if (status === "in_progress") {
      const assignment = await issueAssignment
        .findOne({
          issue: issueId,
          status: "active",
        })
        .session(session);

      if (!assignment) {
        await session.abortTransaction();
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

    await IssueActivity.create(
      [
        {
          issue: issueId,
          performedBy: userId,
          action: status === "resolved" ? "WORK_COMPLETED" : "STATUS_CHANGED",
          description:
            status === "resolved"
              ? "Staff verified the completed work and marked the issue as resolved."
              : `Issue status changed from ${issue.status} to ${status}.`,
          metadata: {
            oldStatus: issue.status,
            newStatus: status,
          },
        },
      ],
      { session },
    );

    const updatedIssue = await Issue.findOneAndUpdate(
      {
        _id: issueId,
        location: { $in: staff.assignedLocations },
        status: issue.status,
      },
      { status },
      {
        new: true,
        session,
        runValidators: true,
      },
    );

    if (!updatedIssue) {
      await session.abortTransaction();

      return res.status(409).json({
        success: false,
        message: "Issue status was modified by another request.",
      });
    }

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
