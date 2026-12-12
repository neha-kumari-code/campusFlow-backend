import mongoose from "mongoose";
const validateIssueId = (req, res, next) => {
  const { issueId } = req.params;
  if (!mongoose.Types.ObjectId.isValid(issueId)) {
    return res.json({
      success: false,
      message: "Invalid issueId",
    });
  }
  next();
};

export default validateIssueId;
