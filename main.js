import express from "express";
import cors from "cors";
import bcrypt from "bcrypt";
import mongoose from "mongoose";
import multer from "multer";

import User from "./models/User.js";
import Car from "./models/Car.js";


// ================= MONGODB =================

mongoose.connect("mongodb://127.0.0.1:27017/car-rent")
.then(() => {
    console.log("MongoDB connected ✅");
})
.catch((err)=>{
    console.log(err);
});



const app = express();



app.use(cors());
app.use(express.json());

app.use("/images", express.static("images"));
app.use("/uploads", express.static("uploads"));




// ================= MULTER =================


const storage = multer.diskStorage({

    destination:(req,file,cb)=>{

        cb(null,"uploads/");

    },


    filename:(req,file,cb)=>{

        cb(null,Date.now()+"-"+file.originalname);

    }


});


const upload = multer({
    storage
});






// ================= AVATAR =================


app.post("/upload-avatar", upload.single("avatar"), (req,res)=>{


    if(!req.file){

        return res.status(400).json({

            success:false,

            message:"No file uploaded"

        });

    }


    res.json({

        success:true,

        image:`/uploads/${req.file.filename}`

    });


});






// ================= HOME =================


app.get("/",(req,res)=>{

    res.send("Car Rent API is running 🚗");

});







// ================= REGISTER =================


app.post("/register", async(req,res)=>{


    try{


        const {email,password}=req.body;



        const exists = await User.findOne({email});


        if(exists){

            return res.status(400).json({

                success:false,

                message:"User already exists"

            });

        }



        const hash = await bcrypt.hash(password,10);



        await User.create({

            email,

            password:hash

        });



        res.json({

            success:true,

            message:"Registration successful"

        });



    }catch(err){


        res.status(500).json({

            message:err.message

        });


    }


});








// ================= LOGIN =================


app.post("/login", async(req,res)=>{


    try{


        const {email,password}=req.body;



        const user = await User.findOne({email});



        if(!user){

            return res.status(401).json({

                message:"Wrong email or password"

            });

        }




        const match = await bcrypt.compare(

            password,

            user.password

        );




        if(!match){

            return res.status(401).json({

                message:"Wrong email or password"

            });

        }




        res.json({

            success:true,

            user:{

                email:user.email,

                avatar:user.avatar

            }

        });



    }catch(err){


        res.status(500).json({

            message:err.message

        });


    }


});








// ================= GET ALL CARS =================


app.get("/cars", async(req,res)=>{


    try{


        const cars = await Car.find();



        const fixedCars = cars.map((car)=>{


            let image = car.image;



            if(image && !image.startsWith("/")){


                image="/images/"+image;


            }



            return {

                ...car._doc,

                image

            };


        });



        res.json(fixedCars);



    }catch(err){


        res.status(500).json({

            message:err.message

        });


    }


});








// ================= GET ONE CAR =================


app.get("/car/:id", async(req,res)=>{


    try{


        const car = await Car.findById(req.params.id);



        if(!car){

            return res.status(404).json({

                message:"Car not found"

            });

        }



        res.json(car);



    }catch(err){


        res.status(500).json({

            message:err.message

        });


    }


});








// ================= ADD CAR OLD =================


app.post("/cars", async(req,res)=>{


    try{


        const car = await Car.create(req.body);



        res.json(car);



    }catch(err){


        res.status(500).json({

            message:err.message

        });


    }


});








// ================= ADD CAR WITH PHOTO =================


app.post("/add-car", upload.single("image"), async(req,res)=>{


    try{


        const {

            brand,

            model,

            year,

            price,

            description,

            owner


        } = req.body;





        if(!req.file){


            return res.status(400).json({

                message:"Photo required"

            });

        }





        const car = await Car.create({

            brand,

            model,

            year,

            price,

            description,

            owner,

            image:`/uploads/${req.file.filename}`


        });





        res.json({

            success:true,

            car

        });



    }catch(err){


        res.status(500).json({

            message:err.message

        });


    }


});








// ================= SERVER =================


app.listen(3000,()=>{

    console.log(
        "🚀 Server running on http://localhost:3000"
    );

});