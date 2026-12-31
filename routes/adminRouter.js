import express from "express";
import {
  addDepartment,
  addHostel,
  addStaff,
} from "../controller/adminController.js";

const adminRouter = express.Router();

adminRouter.post("/add-staff", addStaff);
adminRouter.post("/add-hostel", addHostel);
adminRouter.post("/add-department", addDepartment);
export default adminRouter;
