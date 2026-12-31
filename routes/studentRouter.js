import express from "express";
import { authStudent } from "../middleware/studentMiddleware.js";
import { completeProfile } from "../controller/studentController.js";
import { upload } from "../middleware/upload.js";

const studentRouter = express.Router();
studentRouter.post(
  "/profile/complete",
  authStudent,
  upload.single("profileImg"),
  completeProfile,
);

export default studentRouter;
