import express from "express";
import { getDepartments, getHostels } from "../controller/commonController.js";

const commonRouter = express.Router();
commonRouter.get("/get-hostels", getHostels);
commonRouter.get("/get-departments", getDepartments);
export default commonRouter;
