import express from "express";
import { connect } from "./config/mongodb.js";
import cors from "cors";
import cookieParser from "cookie-parser";
import userRouter from "./routes/userRouter.js";
import { connectCloudinary } from "./config/cloudinary.js";
import dotenv from "dotenv";
import adminRouter from "./routes/adminRouter.js";
import commonRouter from "./routes/commonRouter.js";
import studentRouter from "./routes/studentRouter.js";
import issueRouter from "./routes/issueRouter.js";
const app = express();

dotenv.config();
const port = process.env.PORT || 8000;
connect();
connectCloudinary();
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  }),
);
app.use(express.json());
app.use(cookieParser());

app.use("/v1/api/user", userRouter);
app.use("/v1/api/admin", adminRouter);
app.use("/v1/api/student", studentRouter);
app.use("/v1/api", commonRouter);
app.use("/v1/api/issue", issueRouter);
app.listen(port, () => {
  console.log(`server running on port ${port}`);
});
