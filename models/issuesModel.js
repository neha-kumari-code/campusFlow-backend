import mongoose, { Schema } from "mongoose";

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },

    location: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Location",
      required: true,
    },
    media: [
      {
        type: {
          type: String,
          enum: ["photo", "video"],
          required: true,
        },
        url: {
          type: String,
          required: true,
        },
        publicId: {
          type: String,
          required: true,
        },
      },
    ],
    category: {
      type: String,
      enum: [
        "electricity",
        "water",
        "cleanliness",
        "internet",
        "infrastructure",
        "food",
        "other",
      ],
      required: true,
    },
    status: {
      type: String,
      enum: [
        "reported",
        "being_reviewed",
        "assigned",
        "in_progress",
        "resolved",
        "reopened",
        "closed",
        "rejected",
      ],
      default: "reported",
      required: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reopenReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: null,
    },
  },
  { timestamps: true },
);

export const Issue =
  mongoose.models.Issue || mongoose.model("Issue", issueSchema);
