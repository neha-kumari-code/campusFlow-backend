import express from "express";
import { connect } from "./config/mongodb.js";
import cors from "cors";
import cookieParser from "cookie-parser";
import userRouter from "./routes/userRouter.js";
import { connectCloudinary } from "./config/cloudinary.js";
import dotenv from "dotenv";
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

app.listen(port, () => {
  console.log(`server running on port ${port}`);
});
