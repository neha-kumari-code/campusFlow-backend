import mongoose from "mongoose";

const workerSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    workCategory: {
      type: String,
      enum: [
        "electrician",
        "plumber",
        "carpenter",
        "cleaner",
        "network",
        "other",
      ],
      required: true,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true },
);

export const Worker =
  mongoose.models.Worker || mongoose.model("Worker", workerSchema);
