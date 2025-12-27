import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { createMusicJob, getMusicStatus } from "./musicgptClient";
import { CreateMusicRequest } from "./types";
import { db } from "./db";

dotenv.config();

const app = express();
const port = process.env.PORT ? Number(process.env.PORT) : 8080;

app.use(cors({ origin: true }));
app.use(express.json());

// Health check
app.get("/api/health", (_req, res) => {
  res.json({ ok: true });
});

// Create Music job
app.post("/api/music", async (req, res) => {
  try {
    const body = req.body as CreateMusicRequest;

    if (!body.prompt && !body.music_style && !body.lyrics) {
      return res.status(400).json({
        error: "You must provide at least one of: prompt, music_style, lyrics",
      });
    }

    const result = await createMusicJob(body);
    res.status(202).json(result);
  } catch (err: any) {
    console.error("Error creating music job", err.response?.data ?? err);
    res.status(500).json({
      error: "Failed to create music job",
      details: err.response?.data ?? err.message,
    });
  }
});

// Get Music status by taskId
app.get("/api/music/:taskId", async (req, res) => {
  try {
    const { taskId } = req.params;
    const status = await getMusicStatus(taskId);
    res.json(status);
  } catch (err: any) {
    console.error("Error getting music status", err.response?.data ?? err);
    res.status(500).json({
      error: "Failed to get music status",
      details: err.response?.data ?? err.message,
    });
  }
});

app.listen(port, () => {
  console.log(`MusicGPT backend running at http://localhost:${port}`);
});

// 👉 NUEVA RUTA: guardar canción
app.post("/api/tracks", async (req, res) => {
  try {
    const {
      taskId,
      title,
      lyrics,
      musicStyle,
      audioUrl1,
      audioUrl2,
      coverUrl,
    } = req.body;

    if (!taskId || !title) {
      return res.status(400).json({ error: "taskId y title son obligatorios" });
    }

    await db.execute(
      `INSERT INTO tracks
       (task_id, title, lyrics, music_style, audio_url1, audio_url2, cover_url)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [taskId, title, lyrics || null, musicStyle || null,
       audioUrl1 || null, audioUrl2 || null, coverUrl || null]
    );

    res.status(201).json({ ok: true });
  } catch (err: any) {
    console.error("Error guardando track en BD:", err);
    res.status(500).json({ error: "Error guardando track", details: err.message });
  }
});