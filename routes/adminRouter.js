import express from "express";
import { addStaff } from "../controller/adminController";

const adminRouter = express.router();

adminRouter.post("/add-staff", addStaff);

export default adminRouter;
