import { Student } from "../models/studentModel.js";
import { Location } from "../models/locationModel.js";
import { getVisibilityFilter } from "./filteration.js";
export const visibleLocations = async (user) => {
  const role = user.role;
  if (role == "staff") {
    const locations = await Location.find().select("_id");
    return locations.map((location) => location._id);
  }
  // if role is student
  if (role == "student") {
    const student = await Student.findOne({ user: user._id });
    if (!student) {
      throw new Error("student not found");
    }
    const locations = await Location.find(getVisibilityFilter(student)).select(
      "_id",
    );
    return locations.map((location) => location._id);
  }
  throw new Error("Invalid user role");
};
