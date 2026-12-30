import express from "express";
import {
  createIssue,
  getAllUnresolvedIssues,
  getIssue,
  getLatest3UnresolvedIssues,
  searchIssue,
  upVoteIssue,
  unVoteIssue,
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
  confirmIssueResolution,
  rejectIssueResolution,
} from "../controller/studentController.js";
import { postComment } from "../controller/issueController.js";
import { google, getMe, logout } from "../controller/userController.js";
import { upload } from "../middleware/upload.js";
import { authStudent } from "../middleware/studentMiddleware.js";
import { authUser } from "../middleware/userMiddleware.js";
import validateIssueId from "../middleware/validateIssueId.js";
const userRouter = express.Router();

userRouter.post("/auth", google);
userRouter.get("/logout", authUser, logout);
userRouter.get("/get-me", authUser, getMe);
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
// fix
userRouter.post(
  "/issue/comment/:issueId",
  authUser,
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

userRouter.post(
  "/issue/resolution-confirm/:issueId",
  authStudent,
  validateIssueId,
  confirmIssueResolution,
);

userRouter.post(
  "/issue/resolution-reject/:issueId",
  authStudent,
  validateIssueId,
  rejectIssueResolution,
);
export default userRouter;
