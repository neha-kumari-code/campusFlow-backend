import { Hostel } from "../models/hostelModel.js";
import { Department } from "../models/departmentModel.js";
const getHostels = async (req, res) => {
  try {
    const hostels = await Hostel.find();
    return res.status(200).json({
      success: true,
      hostels,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

const getDepartments = async (req, res) => {
  try {
    const departments = await Department.find();
    return res.status(200).json({
      success: true,
      departments,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

export { getHostels, getDepartments };
