import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { User } from "../models/user-model.js";

function badRequest(res, message) {
  return res.status(400).json({ error: { message } });
}

function unauthorized(res, message) {
  return res.status(401).json({ error: { message } });
}

// POST /auth/register
export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body ?? {};

    // 1-2. eksik alan -> 400 (metin dışı değerler de geçersiz sayılır)
    if (
      typeof name !== "string" ||
      typeof email !== "string" ||
      typeof password !== "string" ||
      !name.trim() ||
      !email.trim() ||
      !password
    ) {
      return badRequest(res, "name, email and password are required");
    }

    // 3. kısa parola -> 400
    if (password.length < 6) {
      return badRequest(res, "Password must be at least 6 characters");
    }

    // 4. bu e-posta zaten kayıtlı -> 409
    const kayitli = await User.findOne({ email: email.trim().toLowerCase() });
    if (kayitli) {
      return res
        .status(409)
        .json({ error: { message: "Email is already registered" } });
    }

    // 5. parolayı hash'le (await unutulmamalı)
    const passwordHash = await bcrypt.hash(password, 10);

    // 6-7. kullanıcıyı oluştur, 201 ile döndür (passwordHash toJSON'da silinir)
    const user = await User.create({ name, email, passwordHash });
    res.status(201).json(user);
  } catch (err) {
    if (err.code === 11000) {
      // aynı anda iki kayıt isteği gelirse veritabanı yakalar
      return res
        .status(409)
        .json({ error: { message: "Email is already registered" } });
    }
    if (err.name === "ValidationError") {
      return badRequest(res, err.message);
    }
    next(err);
  }
}

// POST /auth/login
export async function login(req, res, next) {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return badRequest(res, "email and password are required");
    }

    // kullanıcı yok da, parola yanlış da AYNI mesaj: kimlerin kayıtlı olduğu sızmasın
    const user = await User.findOne({ email: email.trim().toLowerCase() });
    if (!user) return unauthorized(res, "Invalid email or password");

    const dogru = await bcrypt.compare(password, user.passwordHash);
    if (!dogru) return unauthorized(res, "Invalid email or password");

    // token: payload'da sadece kullanıcının _id'si (sub), secret .env'den
    const token = jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || "1h",
    });

    res.json({ token, user });
  } catch (err) {
    next(err);
  }
}

// GET /auth/me (önce requireAuth çalışır, req.user.id dolu gelir)
export async function me(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.user.id)) {
      return unauthorized(res, "Invalid token");
    }
    const user = await User.findById(req.user.id);
    if (!user) return unauthorized(res, "Invalid token"); // kullanıcı silinmiş olabilir
    res.json(user);
  } catch (err) {
    next(err);
  }
}
