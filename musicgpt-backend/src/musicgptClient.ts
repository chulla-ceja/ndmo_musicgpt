import axios from "axios";
import dotenv from "dotenv";
import { CreateMusicRequest, CreateMusicResponse, MusicStatusResponse } from "./types";

dotenv.config();

const MUSICGPT_BASE_URL = "https://api.musicgpt.com/api/public/v1";

const apiKey = process.env.MUSICGPT_API_KEY;
if (!apiKey) {
  throw new Error("MUSICGPT_API_KEY is not set in .env");
}

const http = axios.create({
  baseURL: MUSICGPT_BASE_URL,
  headers: {
    Authorization: apiKey,
    "Content-Type": "application/json",
  },
  timeout: 60_000,
});

// POST /MusicAI :contentReference[oaicite:2]{index=2}
export async function createMusicJob(payload: CreateMusicRequest): Promise<CreateMusicResponse> {
  const body = {
    prompt: payload.prompt,
    music_style: payload.music_style,
    lyrics: payload.lyrics,
    make_instrumental: payload.make_instrumental ?? false,
    vocal_only: payload.vocal_only ?? false,
    voice_id: payload.voice_id,
    webhook_url: undefined, // we’re using polling in this example
  };

  const { data } = await http.post("/MusicAI", body);

  if (!data.success) {
    throw new Error("MusicGPT error: " + (data.message ?? "unknown error"));
  }

  return {
    taskId: data.task_id,
    conversionId1: data.conversion_id_1,
    conversionId2: data.conversion_id_2,
    eta: data.eta,
  };
}

// GET /byId?task_id=... :contentReference[oaicite:3]{index=3}
export async function getMusicStatus(taskId: string): Promise<MusicStatusResponse> {
  const { data } = await http.get("/byId", {
    params: {
      task_id: taskId,
      conversionType: "MUSIC_AI", // 👈 importante
    },
  });

  // Debug opcional (puedes dejarlo unos minutos para ver en consola qué llega)
  console.log("MusicGPT byId response:", JSON.stringify(data, null, 2));

  if (!data.success || !data.conversion) {
    return {
      success: false,
      status: data.conversion?.status ?? "UNKNOWN",
      status_msg: data.conversion?.status_msg ?? data.message,
      raw: data,
    };
  }

  const conv = data.conversion;

  // 👇 Algunos endpoints usan otros nombres de campo
  const audioUrl =
    conv.audio_url ||
    conv.output_file ||
    conv.conversion_path ||
    conv.output_path ||
    null;

  return {
    success: true,
    status: conv.status,
    status_msg: conv.status_msg,
    audio_url: audioUrl || undefined,
    raw: data,
  };
}

