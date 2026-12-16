import { Notification } from "../models/notificationsModel.js";
import { User } from "../models/usersModel.js";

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

export { postComment };
