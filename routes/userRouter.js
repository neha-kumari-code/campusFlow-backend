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
  editComment,
  deleteComment,
  getVotesCount,
  editIssue,
  deleteIssue,
  completeProfile,
  updateProfile,
  viewProfile,
  listMyIssues,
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
userRouter.put("/issue/comment/edit/:commentId", authStudent, editComment);
userRouter.delete(
  "/issue/comment/delete/:commentId",
  authStudent,
  deleteComment,
);
userRouter.get(
  "/issue/votes/:issueId",
  authStudent,
  validateIssueId,
  getVotesCount,
);
userRouter.put(
  "/issue/edit/:issueId",
  authStudent,
  validateIssueId,
  upload.array("media", 5),
  editIssue,
);
userRouter.delete(
  "/issue/delete/:issueId",
  authStudent,
  validateIssueId,
  deleteIssue,
);
userRouter.post(
  "/profile/complete",
  authStudent,
  upload.single("profileImg"),
  completeProfile,
);

userRouter.put(
  "/profile/update",
  authStudent,
  upload.single("profileImg"),
  updateProfile,
);

userRouter.get("/profile", authStudent, viewProfile);

userRouter.get("/issue/list-my-issues", authStudent, listMyIssues);
export default userRouter;
