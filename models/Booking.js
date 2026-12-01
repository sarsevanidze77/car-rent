
import mongoose from "mongoose";

const BookingSchema = new mongoose.Schema(
  {
    carId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Car",
      required: true,
    },

    carName: {
      type: String,
      required: true,
    },

    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    fullName: {
      type: String,
      required: true,
    },

    phone: {
      type: String,
      required: true,
    },

    pickupDate: {
      type: String,
      required: true,
    },

    returnDate: {
      type: String,
      required: true,
    },

    pickupLocation: {
      type: String,
      required: true,
    },

    message: {
      type: String,
      default: "",
    },

    payment: {
      cardHolder: {
        type: String,
        required: true,
      },

      last4: {
        type: String,
        required: true,
        minlength: 4,
        maxlength: 4,
      },

      expiry: {
        type: String,
        required: true,
      },
    },

    status: {
      type: String,
      enum: ["Pending", "Approved", "Rejected", "Completed"],
      default: "Pending",
    },

    carStatus: {
      type: String,
      default: "Booked",
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.model("Booking", BookingSchema);
