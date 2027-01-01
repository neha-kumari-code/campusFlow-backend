import express from "express";
import { google, getMe, logout } from "../controller/userController.js";
import { upload } from "../middleware/upload.js";
import { authUser } from "../middleware/userMiddleware.js";
import validateIssueId from "../middleware/validateIssueId.js";
const userRouter = express.Router();

userRouter.post("/auth", google);
userRouter.get("/logout", authUser, logout);
userRouter.get("/get-me", authUser, getMe);

export default userRouter;
