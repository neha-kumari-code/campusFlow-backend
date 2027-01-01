import express from "express";
import {
  addDepartment,
  addHostel,
  addStaff,
  addLocations,
} from "../controller/adminController.js";

const adminRouter = express.Router();

adminRouter.post("/add-staff", addStaff);
adminRouter.post("/add-hostel", addHostel);
adminRouter.post("/add-department", addDepartment);
adminRouter.post("/add-locations", addLocations);
export default adminRouter;
