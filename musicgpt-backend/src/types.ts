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
  raw?: any;
}
