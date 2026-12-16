import { authUser } from "./userMiddleware.js";

export const authStudent = async (req, res, next) => {
  authUser(req, res, () => {
    if (req.userRole !== "student") {
      if (req.userRole !== "student") {
        return res.status(403).json({
          success: false,
          message: "Student access only",
        });
      }
    }
    next();
  });
};
