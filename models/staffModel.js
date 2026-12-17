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
        default:null
    },
    designation:{
        type:String,
        default:null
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