import mongoose from "mongoose";

const issueActivitySchema = new mongoose.Schema(
  {
    issue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Issue",
      required: true,
      index: true,
    },

    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    action: {
      type: String,
      enum: [
        "ISSUE_CREATED",
        "STATUS_CHANGED",
        "WORKER_ASSIGNED",
        "WORKER_REASSIGNED",
        "WORK_COMPLETED",
        "RESOLUTION_CONFIRMED",
        "RESOLUTION_REJECTED",
        "ISSUE_REOPENED",
      ],
      required: true,
    },

    description: {
      type: String,
      required: true,
      trim: true,
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true },
);

export const IssueActivity =
  mongoose.models.IssueActivity ||
  mongoose.model("IssueActivity", issueActivitySchema);
