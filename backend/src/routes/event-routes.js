import { Router } from "express";
import {
  createEvent,
  deleteEvent,
  getEventById,
  getEvents,
  getUpcomingEvents,
  updateEvent,
} from "../controllers/event-controller.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

// okuma serbest: token istemez
router.get("/", getEvents);
router.get("/upcoming", getUpcomingEvents); // /:id'den ÖNCE olmalı
router.get("/:id", getEventById);

// yazma korumalı: önce requireAuth, token yoksa 401
router.post("/", requireAuth, createEvent);
router.patch("/:id", requireAuth, updateEvent);
router.delete("/:id", requireAuth, deleteEvent);

export default router;
