import { Notification } from "../models/notificationsModel.js";
import { User } from "../models/usersModel.js";
import { Issue } from "../models/issuesModel.js";
import { uploadMultiFilesToCloud } from "../utils/upload2Cloud.js";
import { Vote } from "../models/votesModel.js";
import { deleteCloudinaryMedia } from "../utils/deleteCloudinaryMedia.js";
import { Location } from "../models/locationModel.js";
import { getVisibilityFilter } from "../utils/filteration.js";
import { Comment } from "../models/commentsModel.js";
import { uploadSingleFile2Cloud } from "../utils/uploadSingleFile2Cloud.js";
import { Student } from "../models/studentModel.js";
import { issueAssignment } from "../models/issueAssignment.js";
import { Staff } from "../models/staffModel.js";
import { visibleLocations } from "../utils/visibleLocations.js";
import { filterIssueByStatus } from "../utils/issueFilteration.js";

const searchIssue = async (req, res) => {
  try {
    const { query } = req.query;
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }
    const issues = await Issue.find({
      $or: [
        {
          title: {
            $regex: query,
            $options: "i",
          },
        },
        {
          description: {
            $regex: query,
            $options: "i",
          },
        },
      ],
      status: {
        $nin: ["resolved", "rejected"],
      },
      location: { $in: await visibleLocations(user) },
    }).populate("location");
    return res.json({
      success: true,
      issues,
    });
  } catch (error) {
    return res.json({
      success: false,
      message: `error while searching issues ${error}`,
    });
  }
};

const createIssue = async (req, res) => {
  try {
    const { title, description, category, locationId } = req.body;
    if (!title || !description || !category || !locationId) {
      return res.json({
        success: false,
        message: "details missing",
      });
    }
    const media = req.files;
    const uploadedFiles = await uploadMultiFilesToCloud(req.files || []);

    const files = uploadedFiles.map((file) => ({
      type: file.type,
      url: file.url,
      publicId: file.publicId,
    }));
    const location = await Location.findById(locationId);
    await Issue.create({
      title,
      category,
      description,
      location: locationId,
      media: files,
      status: "reported",
      createdBy: req.userId,
    });
    return res.json({
      success: true,
      message: "Issue created!",
    });
  } catch (error) {
    console.error("Error occurred:", error);
    console.error("Error message:", error.message);
    console.error("Error stack:", error.stack);
    res.status(500).json({
      success: false,
      error,
    });
  }
};

const getIssue = async (req, res) => {
  try {
    const { issueId } = req.params;
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const issue = await Issue.findOne({
      _id: issueId,
      location: { $in: await visibleLocations(user) },
    }).populate("location");
    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }
    return res.json({
      success: true,
      issue,
      isCreatedByYou: issue.createdBy.toString() === req.userId.toString(),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const editIssue = async (req, res) => {
  try {
    const { issueId } = req.params;

    const issue = await Issue.findById(issueId);

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }

    const userId = req.userId;
    const user = await User.findById(userId);

    if (!user || !issue.createdBy.equals(user._id)) {
      return res.status(403).json({
        success: false,
        message: "You don't have permission to edit this issue",
      });
    }

    if (["resolved", "rejected"].includes(issue.status)) {
      return res.status(403).json({
        success: false,
        message: "You cannot edit a resolved or rejected issue",
      });
    }

    const { title, description, category, locationId, existingMedia } =
      req.body;

    // Category and location can only be changed in reported status
    if (
      (category !== undefined || locationId !== undefined) &&
      issue.status !== "reported"
    ) {
      return res.status(403).json({
        success: false,
        message: "Category and location can only be changed in reported status",
      });
    }

    const updatedFields = {};

    // Validate title
    if (title !== undefined) {
      if (typeof title !== "string" || !title.trim()) {
        return res.status(400).json({
          success: false,
          message: "Title cannot be empty",
        });
      }

      updatedFields.title = title.trim();
    }

    // Validate description
    if (description !== undefined) {
      if (typeof description !== "string" || !description.trim()) {
        return res.status(400).json({
          success: false,
          message: "Description cannot be empty",
        });
      }

      updatedFields.description = description.trim();
    }

    // Validate category
    if (category !== undefined) {
      const allowedCategories = [
        "mess",
        "library",
        "hostel",
        "department",
        "wifi",
        "canteen",
        "stationary",
      ];

      if (!allowedCategories.includes(category)) {
        return res.status(400).json({
          success: false,
          message: "Invalid category",
        });
      }

      updatedFields.category = category;
    }

    if (locationId !== undefined) {
      if (!mongoose.Types.ObjectId.isValid(locationId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid location ID",
        });
      }

      const location = await Location.findOne({
        _id: locationId,
        ...getVisibilityFilter(user),
      }).select("_id");

      if (!location) {
        return res.status(403).json({
          success: false,
          message: "This location is not available to you",
        });
      }

      updatedFields.location = location._id;
    }

    // handle - Retain existing media.
    // Add new media.
    // Remove existing media.
    let retainedMedia = issue.media;
    let removedMedia = [];
    let uploadedNewMedia = [];
    if (existingMedia !== undefined) {
      let mediaIds;

      try {
        mediaIds = JSON.parse(existingMedia);
      } catch {
        return res.status(400).json({
          success: false,
          message: "Invalid existingMedia format",
        });
      }

      if (
        !Array.isArray(mediaIds) ||
        !mediaIds.every((id) => typeof id === "string") ||
        new Set(mediaIds).size !== mediaIds.length
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid media IDs",
        });
      }

      const issueMediaIds = issue.media.map((item) => item.publicId);

      if (mediaIds.some((id) => !issueMediaIds.includes(id))) {
        return res.status(400).json({
          success: false,
          message: "Some media does not belong to this issue",
        });
      }

      retainedMedia = issue.media.filter((item) =>
        mediaIds.includes(item.publicId),
      );

      removedMedia = issue.media.filter(
        (item) => !mediaIds.includes(item.publicId),
      );
    }

    // Upload new media files
    const newMediaFiles = req.files || [];
    const finalMediaCount = retainedMedia.length + newMediaFiles.length;

    if (finalMediaCount > 5) {
      return res.status(400).json({
        success: false,
        message: "Maximum 5 media files are allowed",
      });
    }

    // Combine retained media with newly uploaded media
    if (existingMedia !== undefined || newMediaFiles.length > 0) {
      const uploadedNewMedia = await uploadMultiFilesToCloud(newMediaFiles);

      updatedFields.media = [...retainedMedia, ...uploadedNewMedia];
    }
    if (Object.keys(updatedFields).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid fields provided for update",
      });
    }

    let updatedIssue;

    try {
      updatedIssue = await Issue.findByIdAndUpdate(
        issueId,
        { $set: updatedFields },
        { new: true, runValidators: true },
      );

      // The issue may have been deleted between the initial find and this update.
      if (!updatedIssue) {
        await deleteCloudinaryMedia(uploadedNewMedia);

        return res.status(404).json({
          success: false,
          message: "Issue not found",
        });
      }
    } catch (error) {
      // MongoDB update failed, so remove files uploaded for this request.
      await deleteCloudinaryMedia(uploadedNewMedia);

      throw error;
    }
    // Delete removed media from Cloudinary
    await deleteCloudinaryMedia(removedMedia);

    return res.status(200).json({
      success: true,
      message: "Issue updated successfully",
      issue: updatedIssue,
    });
  } catch (error) {
    console.error("Error while editing issue:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const deleteIssue = async (req, res) => {
  try {
    const { issueId } = req.params;
    const issue = await Issue.findById(issueId);

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }

    const userId = req.userId;
    const user = await User.findById(userId);

    if (!user || !issue.createdBy.equals(user._id)) {
      return res.status(403).json({
        success: false,
        message: "You are not the owner of this issue",
      });
    }

    // Delete the issue
    await Issue.findByIdAndDelete(issueId);
    // Delete associated media from Cloudinary
    await deleteCloudinaryMedia(issue.media);

    return res.status(200).json({
      success: true,
      message: "Issue deleted successfully",
    });
  } catch (error) {
    console.error("Error while deleting issue:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const getAllUnresolvedIssues = async (req, res) => {
  try {
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const issues = await Issue.find({
      location: { $in: await visibleLocations(user) },
      status: { $nin: ["resolved", "rejected"] },
    }).sort({ createdAt: -1 });
    return res.json({
      success: true,
      issues,
    });
  } catch (error) {
    return res.json({
      success: false,
      message: error.message,
    });
  }
};

const getLatest3UnresolvedIssues = async (req, res) => {
  try {
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const issues = await Issue.find({
      location: { $in: await visibleLocations(user) },
      status: { $nin: ["resolved", "rejected"] },
    })
      .sort({ createdAt: -1 })
      .limit(3);
    return res.json({
      success: true,
      issues,
    });
  } catch (error) {
    return res.json({
      success: false,
      message: error.message,
    });
  }
};

const postComment = async (req, res) => {
  try {
    const { comment } = req.body;
    const { issueId } = req.params;

    if (!comment || !comment.trim() || !issueId) {
      return res.json({
        success: false,
        message: "Please provide all required fields",
      });
    }
    const trimmedComment = comment.trim();

    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.json({
        success: false,
        message: "user not found",
      });
    }
    // check if the issue exists and is visible to the user
    const issue = await Issue.findOne({
      _id: issueId,
      location: { $in: await visibleLocations(user) },
    });
    if (!issue) {
      return res.json({
        success: false,
        message:
          "Issue not found or you don't have permission to comment on this issue",
      });
    }
    const detail = {
      content: trimmedComment,
      user: userId,
      issue: issueId,
    };

    await Comment.create(detail);

    const notificationDetail = {
      sender: userId,
      recipient: issue.createdBy,
      message: "someone commentend on your issue",
      type: "NEW_COMMENT",
    };

    if (userId.toString() !== issue.createdBy.toString()) {
      await Notification.create(notificationDetail);
    }

    return res.json({
      success: true,
      message: "Successfully Commented!",
    });
  } catch (error) {
    return res.json({
      success: false,
      message: `error while posting comment ${error}`,
    });
  }
};

const getComments = async (req, res) => {
  try {
    const { issueId } = req.params;
    // check if the issue exists and is visible to the user
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.json({
        success: false,
        message: "User not found",
      });
    }
    const issue = await Issue.findOne({
      _id: issueId,
      location: { $in: await visibleLocations(user) },
    });
    if (!issue) {
      return res.json({
        success: false,
        message: `Issue not found or you don't have permission to view comments on this issue`,
      });
    }

    const comments = await Comment.find({ issue: issueId })
      .populate("user", "name profileImg role")
      .sort({ createdAt: -1 });

    return res.json({
      success: true,
      comments,
    });
  } catch (error) {
    return res.json({
      success: false,
      message: `error while getting comments ${error}`,
    });
  }
};

const editComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const { comment } = req.body;
    const userId = req.userId;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID",
      });
    }

    if (typeof comment !== "string" || !comment.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid comment",
      });
    }

    const trimmedComment = comment.trim();

    if (trimmedComment.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Comment cannot exceed 500 characters",
      });
    }

    const updatedComment = await Comment.findOneAndUpdate(
      {
        _id: commentId,
        user: userId,
        content: { $ne: trimmedComment },
      },
      { content: trimmedComment },
      { new: true, runValidators: true },
    );

    if (!updatedComment) {
      const existingComment = await Comment.exists({ _id: commentId });

      return res.status(existingComment ? 403 : 404).json({
        success: false,
        message: existingComment
          ? "You don't have permission to edit this comment or no changes were detected"
          : "Comment not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Comment updated successfully",
      comment: updatedComment,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error while editing comment: ${error.message}`,
    });
  }
};

const deleteComment = async (req, res) => {
  try {
    const { commentId } = req.params;
    const userId = req.userId;

    if (!mongoose.Types.ObjectId.isValid(commentId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid comment ID",
      });
    }

    const deletedComment = await Comment.findOneAndDelete({
      _id: commentId,
      user: userId,
    });

    if (!deletedComment) {
      return res.status(404).json({
        success: false,
        message: "Comment not found or you don't have permission to delete it",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Comment deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `Error while deleting comment: ${error.message}`,
    });
  }
};

const upVoteIssue = async (req, res) => {
  try {
    const { issueId } = req.params;
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.json({
        success: false,
        message: "User not found",
      });
    }
    const issue = await Issue.findOne({
      _id: issueId,
      location: { $in: await visibleLocations(user) },
    });
    if (!issue) {
      return res.json({
        success: false,
        message: `Issue not found or you don't have permission to upvote this issue`,
      });
    }
    if (["resolved", "rejected"].includes(issue.status)) {
      return res.json({
        success: false,
        message: "You cannot upvote a resolved or rejected issue",
      });
    }
    const isVoteExists = await Vote.findOne({ issue: issueId, user: userId });
    if (isVoteExists) {
      return res.json({
        success: false,
        message: "You have already upvoted this issue",
      });
    }
    const detail = {
      issue: issueId,
      user: userId,
    };
    await Vote.create(detail);
    return res.json({
      success: true,
      message: "Successfully Upvoted!",
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "You have already upvoted this issue",
      });
    }

    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

const unVoteIssue = async (req, res) => {
  try {
    const { issueId } = req.params;
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.json({
        success: false,
        message: "User not found",
      });
    }
    const issue = await Issue.findOne({
      _id: issueId,
      location: { $in: await visibleLocations(user) },
    });
    if (!issue) {
      return res.json({
        success: false,
        message: `Issue not found or you don't have permission to unvote this issue`,
      });
    }

    const result = await Vote.deleteOne({ issue: issueId, user: userId });
    if (!result.deletedCount) {
      return res.json({
        success: false,
        message: "You haven't upvoted this issue",
      });
    }
    return res.json({
      success: true,
      message: "Successfully Unvoted!",
    });
  } catch (error) {
    return res.json({
      success: false,
      message: `error while unvoting issue ${error}`,
    });
  }
};

const getVotesCount = async (req, res) => {
  try {
    const { issueId } = req.params;
    const userId = req.userId;
    const user = await User.findById(userId);
    if (!user) {
      return res.json({
        success: false,
        message: "User not found",
      });
    }
    const issue = await Issue.findOne({
      _id: issueId,
      location: { $in: await visibleLocations(user) },
    });
    if (!issue) {
      return res.json({
        success: false,
        message: `Issue not found or you don't have permission to view this issue`,
      });
    }
    const [voteCount, hasVoted] = await Promise.all([
      Vote.countDocuments({ issue: issueId }),
      Vote.exists({ issue: issueId, user: userId }),
    ]);
    return res.json({
      success: true,
      votesCount: voteCount,
      hasVoted: !!hasVoted, // to convert into boolean
    });
  } catch (error) {
    return res.json({
      success: false,
      message: `error while getting votes count ${error}`,
    });
  }
};

const listMyIssues = async (req, res) => {
  try {
    const userId = req.userId;

    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = 5;
    const skip = (page - 1) * limit;

    const [issues, totalIssues] = await Promise.all([
      Issue.find({ createdBy: userId })
        .select("-createdBy")
        .populate("location")
        .sort({ createdAt: -1 })
        .limit(limit)
        .skip(skip),

      Issue.countDocuments({ createdBy: userId }),
    ]);

    const cnts = filterIssueByStatus(issues);
    return res.json({
      success: true,
      issues,
      currentPage: page,
      totalIssues,
      hasMore: skip + issues.length < totalIssues,
      cnts,
    });
  } catch (error) {
    console.error("Error while fetching my issues:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const confirmIssueResolution = async (req, res) => {
  let session;

  try {
    const { issueId } = req.params;
    const userId = req.userId;

    session = await mongoose.startSession();
    session.startTransaction();

    // Check issue ownership and status
    const issue = await Issue.findOne({
      _id: issueId,
      createdBy: userId,
    }).session(session);

    if (!issue) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Issue not found.",
      });
    }

    if (issue.status !== "resolved") {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Only resolved issues can be confirmed.",
      });
    }

    // Find the latest completed assignment
    const assigned = await issueAssignment
      .findOne({
        issue: issueId,
        status: "completed",
      })
      .sort({ assignedAt: -1 })
      .session(session);

    if (!assigned) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "No completed worker assignment found.",
      });
    }

    // Find the staff member who assigned the worker
    const staff = await Staff.findById(assigned.assignedBy).session(session);

    if (!staff) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Responsible staff member not found or inactive.",
      });
    }

    // Atomically close the issue
    const updatedIssue = await Issue.findOneAndUpdate(
      {
        _id: issueId,
        createdBy: userId,
        status: "resolved",
      },
      {
        status: "closed",
      },
      {
        new: true,
        runValidators: true,
        session,
      },
    );

    if (!updatedIssue) {
      await session.abortTransaction();
      return res.status(409).json({
        success: false,
        message: "Issue has already been updated.",
      });
    }

    await IssueActivity.create(
      [
        {
          issue: issueId,
          performedBy: userId,
          action: "RESOLUTION_CONFIRMED",
          description: "Student confirmed the issue resolution.",
          metadata: {
            oldStatus: "resolved",
            newStatus: "closed",
            confirmedBy: userId,
            staffId: staff._id,
          },
        },
      ],
      { session },
    );

    // Notify responsible staff
    const notification = new Notification({
      sender: userId,
      recipient: staff.user,
      type: "RESOLUTION_CONFIRMED",
      message: "The student has confirmed that the issue is resolved.",
    });

    await notification.save({ session });

    await session.commitTransaction();

    return res.status(200).json({
      success: true,
      message: "Issue resolution confirmed successfully.",
    });
  } catch (error) {
    console.error("Confirm issue resolution error:", error);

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

const rejectIssueResolution = async (req, res) => {
  let session;

  try {
    const { issueId } = req.params;
    const userId = req.userId;

    const { reason } = req.body;

    if (
      typeof reason !== "string" ||
      !reason.trim() ||
      reason.trim().length > 500
    ) {
      return res.status(400).json({
        success: false,
        message: "Reason must contain between 1 and 500 characters.",
      });
    }

    session = await mongoose.startSession();
    session.startTransaction();

    // Check issue ownership and status
    const issue = await Issue.findOne({
      _id: issueId,
      createdBy: userId,
    }).session(session);

    if (!issue) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Issue not found.",
      });
    }

    if (issue.status !== "resolved") {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "Only resolved issues can be rejected.",
      });
    }

    // Find the latest completed assignment
    const assigned = await issueAssignment
      .findOne({
        issue: issueId,
        status: "completed",
      })
      .sort({ assignedAt: -1 })
      .session(session);

    if (!assigned) {
      await session.abortTransaction();
      return res.status(400).json({
        success: false,
        message: "No completed worker assignment found.",
      });
    }

    // Find the staff member who assigned the worker
    const staff = await Staff.findById(assigned.assignedBy).session(session);

    if (!staff) {
      await session.abortTransaction();
      return res.status(404).json({
        success: false,
        message: "Responsible staff member not found or inactive.",
      });
    }

    // Atomically reopen the issue
    const updatedIssue = await Issue.findOneAndUpdate(
      {
        _id: issueId,
        createdBy: userId,
        status: "resolved",
      },
      {
        status: "reopened",
        reopenReason: reason.trim(),
      },
      {
        new: true,
        runValidators: true,
        session,
      },
    );

    if (!updatedIssue) {
      await session.abortTransaction();
      return res.status(409).json({
        success: false,
        message: "Issue has already been updated.",
      });
    }

    await IssueActivity.create(
      [
        {
          issue: issueId,
          performedBy: userId,
          action: "RESOLUTION_REJECTED",
          description: "Student rejected the issue resolution.",
          metadata: {
            oldStatus: "resolved",
            newStatus: "reopened",
            rejectedBy: userId,
            reason: reason.trim(),
            staffId: staff._id,
          },
        },
      ],
      { session },
    );

    // Notify responsible staff
    const notification = new Notification({
      sender: userId,
      recipient: staff.user,
      type: "RESOLUTION_REJECTED",
      message: `The student rejected the resolution. Reason: ${reason.trim()}`,
    });

    await notification.save({ session });

    await session.commitTransaction();

    return res.status(200).json({
      success: true,
      message: "Issue resolution rejected successfully.",
    });
  } catch (error) {
    console.error("reject issue resolution error:", error);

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
export {
  searchIssue,
  createIssue,
  getIssue,
  editIssue,
  deleteIssue,
  getAllUnresolvedIssues,
  getLatest3UnresolvedIssues,
  getComments,
  editComment,
  postComment,
  deleteComment,
  upVoteIssue,
  unVoteIssue,
  getVotesCount,
  listMyIssues,
  confirmIssueResolution,
  rejectIssueResolution,
};
