export type MusicStatus = "PENDING" | "RUNNING" | "FAILED" | "COMPLETED" | string;

export interface CreateMusicRequest {
  prompt?: string;
  music_style?: string;
  lyrics?: string;
  make_instrumental?: boolean;
  vocal_only?: boolean;
  voice_id?: string;
}

export interface CreateMusicResponse {
  taskId: string;
  conversionId1?: string;
  conversionId2?: string;
  eta?: number;
}

export interface MusicStatusResponse {
  success: boolean;
  status: MusicStatus;
  status_msg?: string;
  audio_url?: string;
}

export async function createMusic(body: CreateMusicRequest): Promise<CreateMusicResponse> {
  const res = await fetch("/api/music", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Backend error: ${res.status} ${txt}`);
  }
  return res.json();
}

export async function getMusic(taskId: string): Promise<MusicStatusResponse> {
  const res = await fetch(`/api/music/${taskId}`);
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Backend error: ${res.status} ${txt}`);
  }
  return res.json();
}
