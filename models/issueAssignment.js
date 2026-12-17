import mongoose from "mongoose";

const issueAssignmentSchema = new mongoose.Schema(
  {
    issue: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Issue",
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Staff",
      required: true,
    },
    assignedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    assignedAt: {
      type: Date,
      default: Date.now(),
    },
    status: {
      type: String,
      enum: ["active", "reassigned", "completed"],
      default: "active",
      required: true,
    },
  },
  { timestamps: true },
);

issueAssignmentSchema.index(
  { issue: 1 },
  {
    unique: true,
    partialFilterExpression: {
      status: "active",
    },
  },
);

export const issueAssignmentModel =
  mongoose.models.IssueAssign ||
  mongoose.model("IssueAssign", issueAssignmentSchema);
