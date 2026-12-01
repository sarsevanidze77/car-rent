
import mongoose from "mongoose";

const CarSchema = new mongoose.Schema(
  {
    brand: {
      type: String,
      required: true,
      trim: true,
    },
    model: {
      type: String,
      required: true,
      trim: true,
    },
    year: {
      type: Number,
      required: true,
      min: 1900,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    description: {
      type: String,
      default: "",
    },
    image: {
      type: String,
      required: true,
    },
    owner: {
      type: String,
      required: true,
      trim: true,
    },
    fuel: {
      type: String,
      default: "Petrol",
    },
    gear: {
      type: String,
      enum: ["Automatic", "Manual"],
      default: "Automatic",
    },
    people: {
      type: Number,
      default: 5,
      min: 1,
    },
    available: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Car", CarSchema);
