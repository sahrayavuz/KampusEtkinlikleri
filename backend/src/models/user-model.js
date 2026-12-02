import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true, // aynı e-postayla iki kayıt olmasın
      lowercase: true, // "Ayse@X.com" ile "ayse@x.com" aynı sayılsın
      trim: true,
    },
    passwordHash: { type: String, required: true }, // düz parola asla saklanmaz
  },
  {
    timestamps: true,
    toJSON: {
      // res.json ile dönen her kullanıcıdan hash ve __v otomatik silinir
      transform(doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      },
    },
  }
);

export const User = mongoose.model("User", userSchema);
