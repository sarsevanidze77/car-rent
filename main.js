
import "dotenv/config";

import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import multer from "multer";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

import User from "./models/User.js";
import Car from "./models/Car.js";
import Booking from "./models/Booking.js";

const app = express();
const PORT = 3000;

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET არ არის მითითებული ან ძალიან მოკლეა. შეამოწმე .env ფაილი.");
}

// ======================================
// PATHS
// ======================================

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ======================================
// MIDDLEWARE
// ======================================

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ======================================
// UPLOADS
// ======================================

const uploadsPath = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadsPath)) {
  fs.mkdirSync(uploadsPath, { recursive: true });
}

app.use("/uploads", express.static(uploadsPath));
app.use("/images", express.static(path.join(__dirname, "images")));

// ======================================
// MULTER
// ======================================

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsPath);
  },

  filename: (req, file, cb) => {
    const uniqueName =
      Date.now() + "-" + Math.round(Math.random() * 1e9);

    cb(null, uniqueName + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },

  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed"));
    }
  },
});

// ======================================
// AUTHENTICATION
// ======================================

// Token-ის შემოწმება
const authenticateToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message: "ავტორიზაცია საჭიროა",
      });
    }

    const token = authHeader.split(" ")[1];

    const decoded = jwt.verify(token, JWT_SECRET);

    const user = await User.findById(decoded.userId);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "მომხმარებელი აღარ არსებობს",
      });
    }

    req.user = user;

    next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message: "Token არასწორია ან ვადა გაუვიდა",
    });
  }
};

// მხოლოდ Admin-ს აქვს წვდომა
const requireAdmin = (req, res, next) => {
  if (!req.user || String(req.user.role).toLowerCase() !== "admin") {
    return res.status(403).json({
      success: false,
      message: "ამ მოქმედებისთვის Admin-ის უფლებაა საჭირო",
    });
  }

  next();
};

// ======================================
// HOME
// ======================================

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Car Rent API is running 🚗",
  });
});

// ======================================
// REGISTER
// ======================================

app.post("/register", async (req, res) => {
  try {
    const { name, fullName, email, password } = req.body;

    if (!email || !password || !(name || fullName)) {
      return res.status(400).json({
        success: false,
        message: "ყველა აუცილებელი ველი შეავსე",
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "პაროლი მინიმუმ 6 სიმბოლო უნდა იყოს",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: "ეს ელფოსტა უკვე რეგისტრირებულია",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      name: (name || fullName).trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "user",
    });

    const safeUser = user.toObject();
    delete safeUser.password;

    res.status(201).json({
      success: true,
      message: "რეგისტრაცია წარმატებულია",
      user: safeUser,
    });
  } catch (error) {
    console.error("REGISTER ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ======================================
// LOGIN WITH JWT
// ======================================

app.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "შეავსე ყველა ველი",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const user = await User.findOne({
      email: normalizedEmail,
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "მომხმარებელი ვერ მოიძებნა",
      });
    }

    const passwordMatch = await bcrypt.compare(
      password,
      user.password
    );

    if (!passwordMatch) {
      return res.status(400).json({
        success: false,
        message: "პაროლი არასწორია",
      });
    }

    const role = String(user.role || "user").toLowerCase();

    const token = jwt.sign(
      {
        userId: user._id.toString(),
      },
      JWT_SECRET,
      {
        expiresIn: "8h",
      }
    );

    const safeUser = user.toObject();
    delete safeUser.password;

    safeUser.role = role;

    res.json({
      success: true,
      message: "შესვლა წარმატებულია",
      token,
      user: safeUser,
    });
  } catch (error) {
    console.error("LOGIN ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ======================================
// UPLOAD AVATAR
// ======================================

app.post(
  "/upload-avatar",
  upload.single("avatar"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          message: "აირჩიე ფოტო",
        });
      }

      const email = req.body.email;

      if (!email) {
        return res.status(400).json({
          success: false,
          message: "Email აუცილებელია",
        });
      }

      const user = await User.findOne({
        email: email.trim().toLowerCase(),
      });

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "მომხმარებელი ვერ მოიძებნა",
        });
      }

      user.avatar = `/uploads/${req.file.filename}`;

      await user.save();

      res.json({
        success: true,
        message: "პროფილის ფოტო განახლდა",
        avatar: user.avatar,
      });
    } catch (error) {
      console.error("AVATAR ERROR:", error);

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
);

// ======================================
// GET ALL CARS
// ======================================

app.get("/cars", async (req, res) => {
  try {
    const cars = await Car.find().sort({
      createdAt: -1,
    });

    res.json(cars);
  } catch (error) {
    console.error("GET CARS ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ======================================
// GET ONE CAR
// ======================================

app.get("/car/:id", async (req, res) => {
  try {
    const car = await Car.findById(req.params.id);

    if (!car) {
      return res.status(404).json({
        success: false,
        message: "მანქანა ვერ მოიძებნა",
      });
    }

    res.json(car);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ======================================
// ADD CAR WITH IMAGE
// ======================================

app.post(
  "/add-car",
  upload.single("image"),
  async (req, res) => {
    try {
      const {
        brand,
        model,
        year,
        price,
        description,
        owner,
        fuel,
        gear,
        people,
      } = req.body;

      const image = req.file
        ? `/uploads/${req.file.filename}`
        : req.body.image;

      if (!image) {
        return res.status(400).json({
          success: false,
          message: "მანქანის ფოტო აუცილებელია",
        });
      }

      const car = await Car.create({
        brand,
        model,
        year: Number(year),
        price: Number(price),
        description,
        image,
        owner,
        fuel,
        gear,
        people: Number(people) || 5,
      });

      res.status(201).json({
        success: true,
        message: "მანქანა წარმატებით დაემატა",
        car,
      });
    } catch (error) {
      console.error("ADD CAR ERROR:", error);

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
);

// ======================================
// ADD CAR WITHOUT IMAGE UPLOAD
// ======================================

app.post("/cars", async (req, res) => {
  try {
    const car = await Car.create(req.body);

    res.status(201).json({
      success: true,
      message: "მანქანა დაემატა",
      car,
    });
  } catch (error) {
    console.error("POST CARS ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ======================================
// UPDATE CAR
// ======================================

app.put(
  "/cars/:id",
  upload.single("image"),
  async (req, res) => {
    try {
      const car = await Car.findById(req.params.id);

      if (!car) {
        return res.status(404).json({
          success: false,
          message: "მანქანა ვერ მოიძებნა",
        });
      }

      const updateData = {
        brand: req.body.brand || car.brand || car.name || "Unknown",
        model: req.body.model || car.model || "Unknown",

        year:
          Number(req.body.year) ||
          car.year ||
          new Date().getFullYear(),

        price:
          Number(req.body.price) ||
          car.price ||
          car.pricePerDay ||
          0,

        description: req.body.description ?? car.description ?? "",
        owner: req.body.owner || car.owner || "admin",
        fuel: req.body.fuel || car.fuel || "Petrol",
        gear: req.body.gear || car.gear || "Automatic",
        people: Number(req.body.people) || car.people || 5,
      };

      if (req.file) {
        updateData.image = `/uploads/${req.file.filename}`;
      }

      const updatedCar = await Car.findByIdAndUpdate(
        req.params.id,
        { $set: updateData },
        {
          new: true,
          runValidators: false,
        }
      );

      res.json({
        success: true,
        message: "მანქანა წარმატებით განახლდა",
        car: updatedCar,
      });
    } catch (error) {
      console.error("UPDATE CAR ERROR:", error);

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
);

// ======================================
// DELETE CAR
// ======================================

app.delete("/cars/:id", async (req, res) => {
  try {
    const car = await Car.findById(req.params.id);

    if (!car) {
      return res.status(404).json({
        success: false,
        message: "მანქანა ვერ მოიძებნა",
      });
    }

    const activeBooking = await Booking.findOne({
      carId: car._id,
      status: {
        $in: ["Pending", "Approved"],
      },
    });

    if (activeBooking) {
      return res.status(400).json({
        success: false,
        message: "მანქანას აქტიური ჯავშანი აქვს და ვერ წაიშლება",
      });
    }

    await Car.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: "მანქანა წარმატებით წაიშალა",
    });
  } catch (error) {
    console.error("DELETE CAR ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ======================================
// CREATE BOOKING
// ======================================

app.post("/book-car", async (req, res) => {
  try {
    const {
      carId,
      carName,
      userEmail,
      fullName,
      phone,
      pickupDate,
      returnDate,
      pickupLocation,
      message,
      payment,
    } = req.body;

    if (
      !carId ||
      !carName ||
      !userEmail ||
      !fullName ||
      !phone ||
      !pickupDate ||
      !returnDate ||
      !pickupLocation
    ) {
      return res.status(400).json({
        success: false,
        message: "ჯავშნის ყველა აუცილებელი ველი შეავსე",
      });
    }

    if (
      !payment?.cardHolder ||
      !payment?.last4 ||
      !payment?.expiry
    ) {
      return res.status(400).json({
        success: false,
        message: "გადახდის ინფორმაცია არასრულია",
      });
    }

    if (!/^\d{4}$/.test(String(payment.last4))) {
      return res.status(400).json({
        success: false,
        message: "ბარათის ბოლო 4 ციფრი არასწორია",
      });
    }

    const car = await Car.findById(carId);

    if (!car) {
      return res.status(404).json({
        success: false,
        message: "მანქანა ვერ მოიძებნა",
      });
    }

    const booking = await Booking.create({
      carId,
      carName,
      userEmail: userEmail.trim().toLowerCase(),
      fullName,
      phone,
      pickupDate,
      returnDate,
      pickupLocation,
      message: message || "",

      payment: {
        cardHolder: payment.cardHolder,
        last4: String(payment.last4),
        expiry: payment.expiry,
      },

      status: "Pending",
      carStatus: "Booked",
    });

    res.status(201).json({
      success: true,
      message: "ჯავშანი წარმატებით შეიქმნა",
      booking,
    });
  } catch (error) {
    console.error("BOOKING ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ======================================
// GET ALL BOOKINGS
// ======================================

app.get("/bookings", async (req, res) => {
  try {
    const bookings = await Booking.find().sort({
      createdAt: -1,
    });

    res.json(bookings);
  } catch (error) {
    console.error("GET BOOKINGS ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ======================================
// GET BOOKINGS BY EMAIL
// ======================================

app.get("/bookings/:email", async (req, res) => {
  try {
    const bookings = await Booking.find({
      userEmail: req.params.email.trim().toLowerCase(),
    }).sort({
      createdAt: -1,
    });

    res.json(bookings);
  } catch (error) {
    console.error("GET USER BOOKINGS ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ======================================
// GET ALL USERS - ADMIN ONLY
// ======================================

app.get(
  "/users",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const users = await User.find()
        .select("-password")
        .sort({ createdAt: -1 });

      res.json(users);
    } catch (error) {
      console.error("GET USERS ERROR:", error);

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
);

// ======================================
// DELETE USER - ADMIN ONLY
// ======================================

app.delete(
  "/users/:id",
  authenticateToken,
  requireAdmin,
  async (req, res) => {
    try {
      const { id } = req.params;

      if (!mongoose.isValidObjectId(id)) {
        return res.status(400).json({
          success: false,
          message: "მომხმარებლის ID არასწორია",
        });
      }

      const user = await User.findById(id);

      if (!user) {
        return res.status(404).json({
          success: false,
          message: "მომხმარებელი ვერ მოიძებნა",
        });
      }

      // Admin-ის ანგარიშის წაშლა აკრძალულია
      if (String(user.role).toLowerCase() === "admin") {
        return res.status(403).json({
          success: false,
          message: "Admin-ის ანგარიშის წაშლა შეუძლებელია",
        });
      }

      // საკუთარი ანგარიშის წაშლაც აკრძალულია
      if (user._id.toString() === req.user._id.toString()) {
        return res.status(403).json({
          success: false,
          message: "საკუთარი ანგარიშის წაშლა შეუძლებელია",
        });
      }

      // მომხმარებლის ატვირთული ავატარის წაშლა
      if (user.avatar && user.avatar.startsWith("/uploads/")) {
        const avatarName = path.basename(user.avatar);
        const avatarPath = path.join(uploadsPath, avatarName);

        if (fs.existsSync(avatarPath)) {
          fs.unlinkSync(avatarPath);
        }
      }

      // მომხმარებლის წაშლა
      await User.findByIdAndDelete(id);

      // ძველი ჯავშნები შეგნებულად რჩება ისტორიაში
      res.json({
        success: true,
        message: "მომხმარებელი წარმატებით წაიშალა",
        deletedUserId: id,
      });
    } catch (error) {
      console.error("DELETE USER ERROR:", error);

      res.status(500).json({
        success: false,
        message: error.message,
      });
    }
  }
);

// ======================================
// UPDATE BOOKING STATUS
// ======================================

app.patch("/bookings/:id/status", async (req, res) => {
  try {
    const { status } = req.body;

    const allowedStatuses = [
      "Pending",
      "Approved",
      "Rejected",
      "Completed",
    ];

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "არასწორი სტატუსი",
      });
    }

    const booking = await Booking.findByIdAndUpdate(
      req.params.id,
      { status },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: "ჯავშანი ვერ მოიძებნა",
      });
    }

    res.json({
      success: true,
      message: "ჯავშნის სტატუსი განახლდა",
      booking,
    });
  } catch (error) {
    console.error("BOOKING STATUS ERROR:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// ======================================
// ERROR HANDLER
// ======================================

app.use((error, req, res, next) => {
  console.error("SERVER ERROR:", error);

  res.status(error.status || 500).json({
    success: false,
    message: error.message || "Server error",
  });
});

// ======================================
// DATABASE CONNECTION
// ======================================

mongoose
  .connect("mongodb://127.0.0.1:27017/car-rent")
  .then(() => {
    console.log("MongoDB connected successfully");

    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection error:", error);
  });
