import jwt from "jsonwebtoken";

export const authUser = async (req, res, next) => {
  try {
    const token = req.cookies?.token;
    if (!token) {
      return res.json({
        success: false,
        message: "invalid token",
      });
    }
    const decodedToken = jwt.verify(token, process.env.JWT_SECRET);
    req.userId = decodedToken.id;
    req.userRole = decodedToken.role;
    next();
  } catch (error) {
    return res.json({
      success: false,
      message: `Authentication Failed ${error.message}`,
    });
  }
};
