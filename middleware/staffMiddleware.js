import { authUser } from "./userMiddleware.js";

export const authStaff = async (req, res, next) => {
  authUser(req, res, () => {
    if (req.userRole !== "staff") {
      if (req.userRole !== "student") {
        return res.status(403).json({
          success: false,
          message: "staff access only",
        });
      }
    }
    next();
  });
};
