import mongoose, { Schema } from "mongoose";

const blacklistTokenSchema = new mongoose.Schema({
  token: {
    type: String,
    required: true,
  },
});

export const blacklistModel = new mongoose.model(
  "BlackListToken",
  blacklistTokenSchema,
);
