import mongoose from "mongoose";

const staffSchema=new mongoose.Schema({
    user:{
        type:mongoose.Schema.Types.ObjectId,
        ref:'User',
        required:true
    },
    employeeId:{
        type:string,
        unique:true,
        required:true
    }
    department:{
        type:String,
        required:true
    },
    designation:{
        type:String,
        required:true
    },
    assignedLocations:[
        {
            type:mongoose.Types.ObjectId,
            ref:'Location'
        }
    ],
    isActive:{
        type:Boolean,
        default:'true'
    }
})

export const Staff=mongoose.models.Staff || mongoose.model('Staff',staffSchema)