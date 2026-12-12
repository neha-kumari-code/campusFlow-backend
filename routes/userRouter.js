import express from "express";
import {
  createIssue,
  getAllUnresolvedIssues,
  getIssue,
  getLatest3UnresolvedIssues,
  google,
  searchIssue,
  upVoteIssue,
  unVoteIssue,
  postComment,
  getComments,
  getVotesCount,
} from "../controller/studentController.js";
import { upload } from "../middleware/upload.js";
import { authStudent } from "../middleware/studentMiddleware.js";
import validateIssueId from "../middleware/validateIssueId.js";
const userRouter = express.Router();

userRouter.post("/login", google);
userRouter.post("/unresolved", authStudent, getAllUnresolvedIssues);
userRouter.post("/unresolved/latest", authStudent, getLatest3UnresolvedIssues);
userRouter.post("/create", authStudent, upload.array("media", 5), createIssue);
userRouter.get("/get/:issueId", authStudent, getIssue);
userRouter.get("/issues/search", authStudent, searchIssue);
userRouter.post(
  "/issue/upvote/:issueId",
  authStudent,
  validateIssueId,
  upVoteIssue,
);
userRouter.post(
  "/issue/unvote/:issueId",
  authStudent,
  validateIssueId,
  unVoteIssue,
);
userRouter.post(
  "/issue/comment/:issueId",
  authStudent,
  validateIssueId,
  postComment,
);
userRouter.get(
  "/issue/comments/:issueId",
  authStudent,
  validateIssueId,
  getComments,
);
userRouter.get(
  "/issue/votes/:issueId",
  authStudent,
  validateIssueId,
  getVotesCount,
);
export default userRouter;
