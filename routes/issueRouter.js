import express from "express";
import { authStudent } from "../middleware/studentMiddleware.js";
import { upload } from "../middleware/upload.js";
import {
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
} from "../controller/issueController.js";
import { authUser } from "../middleware/userMiddleware.js";
import validateIssueId from "../middleware/validateIssueId.js";

const issueRouter = express.Router();
issueRouter.post("/unresolved", authStudent, getAllUnresolvedIssues);
issueRouter.post("/unresolved/latest", authStudent, getLatest3UnresolvedIssues);
issueRouter.post("/create", authStudent, upload.array("media", 5), createIssue);
issueRouter.get("/get/:issueId", authStudent, getIssue);
issueRouter.post("/upvote/:issueId", authStudent, validateIssueId, upVoteIssue);
issueRouter.post("/unvote/:issueId", authStudent, validateIssueId, unVoteIssue);
issueRouter.post("/comment/:issueId", authUser, validateIssueId, postComment);
issueRouter.get(
  "/comments/:issueId",
  authStudent,
  validateIssueId,
  getComments,
);
issueRouter.put("/comment/edit/:commentId", authStudent, editComment);
issueRouter.delete("/comment/delete/:commentId", authStudent, deleteComment);
issueRouter.get("/votes/:issueId", authStudent, validateIssueId, getVotesCount);
issueRouter.put(
  "/edit/:issueId",
  authStudent,
  validateIssueId,
  upload.array("media", 5),
  editIssue,
);
issueRouter.delete(
  "/issue/delete/:issueId",
  authStudent,
  validateIssueId,
  deleteIssue,
);

issueRouter.get("/list-my-issues", authStudent, listMyIssues);

issueRouter.post(
  "/resolution-confirm/:issueId",
  authStudent,
  validateIssueId,
  confirmIssueResolution,
);

issueRouter.post(
  "/resolution-reject/:issueId",
  authStudent,
  validateIssueId,
  rejectIssueResolution,
);
issueRouter.get("/search", authStudent, searchIssue);

export default issueRouter;
