import { User } from "../models/usersModel.js";
import { googleClient } from "../config/google.js";
import jwt from "jsonwebtoken";
import { Issue } from "../models/issuesModel.js";
import { uploadMultiFilesToCloud } from "../utils/upload2Cloud.js";
import { Location } from "../models/locationModel.js";
import { getVisibilityFilter } from "../utils/filteration.js";
import { Comment } from "../models/commentsModel.js";
const google = async (req, res) => {
  try {
    const { googleIdToken } = req.body;
    if (!googleIdToken) {
      return res.status(401).json({
        success: false,
        message: "credentials is required!",
      });
    }
    const ticket = await googleClient.verifyIdToken({
      idToken: googleIdToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    const { sub: googleId, name, email, picture, email_verified } = payload;
    if (!email || !email_verified) {
      return res.status(400).json({
        success: false,
        message: "Google gmail is required!",
      });
    }

    let user = await User.findOne({ googleId });
    if (!user) {
      // we have to create the user
      const detail = {
        name,
        email,
        googleId,
        profileImg: picture || "",
        role: "student",
      };
      user = await User.create(detail);
    }
    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
      expiresIn: "7d",
    });
    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * 24 * 60 * 60 * 1000,
      sameSite: "lax",
    });
    return res.status(200).json({
      success: true,
      message: "logged in successfully!",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: `error while login/register ${error.message}`,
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
    const uploadedFile = await uploadMultiFilesToCloud(media);
    const files = uploadedFile.map((f) => {
      url: f.secure_url;
    });
    const location = await Location.findById(locationId);
    await Issue.create({
      title,
      category,
      description,
      locationId,
      media: files,
      status: "pending",
      createdBy: req.body.userId,
    });
    return res.json({
      success: true,
      message: "Issue created!",
    });
  } catch (error) {}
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
    }).select("-createdBy");
    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found",
      });
    }
    return res.json({
      success: true,
      issue,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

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
    });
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
      content: comment,
      user: req.user.id,
      issue: issueId,
    };

    await Comment.create(detail);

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

// const editIssue = async (req, res) => {
//   try {
//     const { issueId } = req.params;
//     const issue = await Issue.findById(issueId);
//     if (!issue) {
//       return res.json({
//         success: false,
//         message: "Issue not found",
//       });
//     }
//     const userId = req.userId;
//     const user = await User.findById(userId);
//     if(!user || !issue.createdBy.equals(user._id)) {
//       return res.json({
//         success: false,
//         message: "User not found or you don't have permission to edit this issue",
//       });
//     }

//   }
// };

export {
  google,
  getAllUnresolvedIssues,
  getLatest3UnresolvedIssues,
  createIssue,
  getIssue,
  searchIssue,
  postComment,
  getComments,
  upVoteIssue,
  unVoteIssue,
  getVotesCount,
};
