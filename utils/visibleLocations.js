export const visibleLocations = async (user) => {
  try {
    const locations = await Location.find({
      ...getVisibilityFilter(user),
    }).select("_id");
    return locations.map((location) => location._id);
  } catch (error) {
    console.log(error);
  }
};
