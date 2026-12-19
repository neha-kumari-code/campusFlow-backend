import mongoose from "mongoose";
import { Worker } from "../models/workersModel";

const viewAssignedIssues = async (req, res) => {
  try {
    const userId = req.userId;

    const worker = await Worker.findOne({
      user: req.userId,
      isActive: true,
    });

    if (!worker) {
      return res.status(403).json({
        success: false,
        message: "Worker not found or inactive.",
      });
    }

    const issues = await issueAssignment
      .find({
        assignedTo: worker._id,
        status: "active",
      })
      .populate("issue")
      .sort({ assignedAt: -1 });

    return res.status(200).json({
      success: true,
      issues,
    });
  } catch (error) {
    return res.json({
      success: false,
      message: `error while getting assigned issue ${error} `,
    });
  }
};
