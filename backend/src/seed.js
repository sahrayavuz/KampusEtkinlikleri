import "dotenv/config";
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDatabase } from "./config/database.js";
import { Event } from "./models/event-model.js";
import { User } from "./models/user-model.js";
import { seedEvents } from "./data/seed-events.js";

await connectDatabase();

// 1. etkinlikleri VE kullanıcıları temizle (tekrar çalışınca unique hatası olmasın)
await Event.deleteMany({});
await User.deleteMany({});

// 2. seed kullanıcısı: parolası rastgele, bilinmesi gerekmiyor, hash olarak saklanır
const passwordHash = await bcrypt.hash(randomBytes(16).toString("hex"), 10);
const seedUser = await User.create({
  name: "Seed Kullanıcı",
  email: "seed@ornek.com",
  passwordHash,
});

// 3-4. bütün örnek etkinliklerin sahibi seed kullanıcısı
const created = await Event.insertMany(
  seedEvents.map((e) => ({ ...e, owner: seedUser._id }))
);
console.log(`${created.length} etkinlik eklendi`);

await mongoose.disconnect();
