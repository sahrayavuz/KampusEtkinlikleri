import mongoose from "mongoose";
import { Event } from "../models/event-model.js";
import { todayStart } from "../utils/date.js";

// değiştirilemeyen alanlar (PATCH'te yasak)
const KORUNAN_ALANLAR = ["_id", "createdAt", "updatedAt", "__v", "owner"];

function notFound(res) {
  return res.status(404).json({ error: { message: "Event not found" } });
}

function forbidden(res) {
  return res
    .status(403)
    .json({ error: { message: "You can only change your own events" } });
}

// owner bir ObjectId, req.user.id bir metin: önce ikisini metne çevir, sonra karşılaştır
function sahibiMi(event, userId) {
  return String(event.owner) === String(userId);
}

// Doğrulama ya da tür hatası -> 400, diğerleri -> 500 (next)
function handleError(err, res, next) {
  if (err.name === "ValidationError" || err.name === "CastError") {
    return res.status(400).json({ error: { message: err.message } });
  }
  next(err);
}

// GET /events (?search=git & ?category=Atölye, ikisi birlikte de olur)
export async function getEvents(req, res, next) {
  try {
    const { category, search } = req.query;
    const filter = {};
    if (typeof category === "string" && category) {
      filter.category = category;
    }
    if (typeof search === "string" && search) {
      // ( * ? gibi işaretler aramayı bozmasın
      const guvenli = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.title = { $regex: guvenli, $options: "i" };
    }
    const events = await Event.find(filter).sort({ date: 1, time: 1 });
    res.json(events);
  } catch (err) {
    next(err);
  }
}

// GET /events/upcoming (bugün ve sonrası, en yakın önce)
export async function getUpcomingEvents(req, res, next) {
  try {
    const events = await Event.find({ date: { $gte: todayStart() } }).sort({
      date: 1,
      time: 1,
    });
    res.json(events);
  } catch (err) {
    next(err);
  }
}

// GET /events/:id
export async function getEventById(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const event = await Event.findById(req.params.id);
    if (!event) return notFound(res);
    res.json(event);
  } catch (err) {
    next(err);
  }
}

// POST /events (token gerekir, owner token'dan gelir)
export async function createEvent(req, res, next) {
  try {
    // owner SONRA yazılır: body'deki sahte owner ezilir
    const event = await Event.create({ ...(req.body ?? {}), owner: req.user.id });
    res.status(201).json(event);
  } catch (err) {
    handleError(err, res, next);
  }
}

// PATCH /events/:id (token gerekir; sadece sahibi, sadece gönderilen alanlar)
export async function updateEvent(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);

    // önce bul: "bu etkinlik kimin?" sorusu değiştirmeden ÖNCE sorulur
    const mevcut = await Event.findById(req.params.id);
    if (!mevcut) return notFound(res); // yok -> 404
    if (!sahibiMi(mevcut, req.user.id)) return forbidden(res); // başkasının -> 403

    const body = req.body ?? {};
    if (Object.keys(body).length === 0) {
      return res.status(400).json({ error: { message: "Body is empty" } });
    }
    const korunan = Object.keys(body).filter((k) =>
      KORUNAN_ALANLAR.includes(k)
    );
    if (korunan.length > 0) {
      return res
        .status(400)
        .json({ error: { message: `${korunan.join(", ")} cannot be changed` } });
    }
    const event = await Event.findByIdAndUpdate(req.params.id, body, {
      returnDocument: "after", // güncellenmiş kaydı döndür
      runValidators: true, // schema kuralları burada da çalışsın
    });
    if (!event) return notFound(res); // arada silindiyse
    res.json(event);
  } catch (err) {
    handleError(err, res, next);
  }
}

// DELETE /events/:id (token gerekir; sadece sahibi; 204, gövde yok)
export async function deleteEvent(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);

    const mevcut = await Event.findById(req.params.id);
    if (!mevcut) return notFound(res); // ikinci silme de buraya düşer
    if (!sahibiMi(mevcut, req.user.id)) return forbidden(res);

    await Event.findByIdAndDelete(req.params.id);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
