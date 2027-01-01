import express from "express";
import { authStudent } from "../middleware/studentMiddleware.js";
import {
  completeProfile,
  getAllowableLocations,
  updateProfile,
  viewProfile,
} from "../controller/studentController.js";
import { upload } from "../middleware/upload.js";

const studentRouter = express.Router();
studentRouter.post(
  "/profile/complete",
  authStudent,
  upload.single("profileImg"),
  completeProfile,
);
studentRouter.get("/get-locations", authStudent, getAllowableLocations);
studentRouter.get("/profile", authStudent, viewProfile);

studentRouter.put(
  "/profile/update",
  authStudent,
  upload.single("profileImg"),
  updateProfile,
);
export default studentRouter;
