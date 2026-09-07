import jwt from "jsonwebtoken";
import { requiresEmailVerification } from "../libs/production-config.js";
import User from "../models/user.js";

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Access denied. No token provided." });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof decoded !== "object" || !/^[0-9a-fA-F]{24}$/.test(decoded.userId ?? "")) return res.status(401).json({ message: "Invalid token." });

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(401).json({ message: "Invalid token. User not found." });
    }

    if ((decoded.tokenVersion ?? 0) !== (user.tokenVersion ?? 0) || (requiresEmailVerification() && !user.isEmailVerified)) {
      return res.status(401).json({ message: "Please sign in again with a verified account." });
    }
    req.user = user;
    next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Token expired. Please sign in again." });
    }
    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({ message: "Invalid token." });
    }
    return res.status(500).json({ message: "Internal server error." });
  }
};

export default authenticate;
