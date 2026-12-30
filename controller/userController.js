import { googleClient } from "../config/google.js";
import { IssueActivity } from "../models/issueActivityModel.js";
import { User } from "../models/usersModel.js";
import jwt from "jsonwebtoken";
import { issueAssignment } from "../models/issueAssignment.js";
import { blacklistModel } from "../models/blackListToken.js";
import { Student } from "../models/studentModel.js";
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
      audience: process.env.VITE_GOOGLE_CLIENT_ID,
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
    const token = jwt.sign(
      { id: user._id, role: user.role },
      process.env.JWT_SECRET,
      {
        expiresIn: "7d",
      },
    );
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

const logout = async (req, res) => {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.status(400).json({
        success: false,
        message: "Token is required",
      });
    }
    await blacklistModel.create({ token });

    res.clearCookie("token", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
    });
    return res.status(200).json({
      succes: true,
      message: "logged out successfully!",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error?.message || "Internal server error",
    });
  }
};

const getIssueActivity = async (req, res) => {
  try {
    const { issueId } = req.params;
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found.",
      });
    }

    const issue = await Issue.findById(issueId);

    if (!issue) {
      return res.status(404).json({
        success: false,
        message: "Issue not found.",
      });
    }

    if (user.role === "student") {
      if (!issue.createdBy.equals(user._id)) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized access.",
        });
      }
    } else if (user.role === "staff") {
      const staff = await Staff.findOne({
        user: user._id,
        isActive: true,
      });

      if (
        !staff ||
        !staff.assignedLocations.some((id) => id.equals(issue.location))
      ) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized access.",
        });
      }
    } else if (user.role === "worker") {
      const worker = await Worker.findOne({ user: req.userId, isActive: true });
      if (!worker) {
        return res.status(403).json({
          success: false,
          message: "worker does not found or inactive",
        });
      }
      const assigned = await issueAssignment.findOne({
        issue: issueId,
        assignedTo: worker._id,
      });
      if (!assigned) {
        return res.status(403).json({
          success: false,
          message: "You are not authorized to view this issue activity.",
        });
      }
    } else if (user.role !== "admin") {
      return res.status(403).json({
        success: false,
        message: "Unauthorized access.",
      });
    }

    const activities = await IssueActivity.find({
      issue: issueId,
    })
      .populate("performedBy", "name profileImg role")
      .sort({ createdAt: 1 });

    return res.status(200).json({
      success: true,
      count: activities.length,
      activities,
    });
  } catch (error) {
    console.error("Get issue activity error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};

const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    let profile = null;

    if (req.userRole === "student") {
      profile = await Student.findOne({ user: user._id });
    } else if (req.userRole === "staff") {
      profile = await Staff.findOne({ user: user._id });
    } else if (req.userRole === "worker") {
      profile = await Worker.findOne({ user: user._id });
    }

    return res.status(200).json({
      success: true,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      profile,
      isProfileComplete: Boolean(profile),
    });
  } catch (error) {
    console.error("Get Me Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal Server Error",
    });
  }
};

export { google, getMe, logout };
