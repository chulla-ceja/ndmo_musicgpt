// src/MusicGenerator.tsx
import React, { useState, useEffect, FormEvent } from "react";
import "./MusicGenerator.css";
import { FiSun, FiMoon } from "react-icons/fi";
import { useTheme } from "./ThemeContext";

type CreateMusicResponse = {
  taskId: string;
  conversionId1?: string;
  conversionId2?: string;
  eta?: number;
};

type MusicStatusResponse = {
  success: boolean;
  status: string;
  status_msg?: string;
  audio_url?: string;
  raw?: any;
};

type HistoryItem = {
  taskId: string;
  title: string;
  status: string;
  audioUrl1?: string;
  audioUrl2?: string;
  coverUrl?: string;
  createdAt: string;
  lyrics?: string;
  musicStyle?: string;
  rating?: number;
};

const API_BASE_URL = "http://localhost:8080"; // backend Node (MusicGPT)
const PHP_API_BASE = "http://localhost/music-api"; // XAMPP (tracks)

const MusicGenerator: React.FC = () => {
  const { theme, toggleTheme } = useTheme();

  // Form fields
  const [lyrics, setLyrics] = useState("");
  const [musicStyle, setMusicStyle] = useState("");
  const [instrumentalOnly, setInstrumentalOnly] = useState(false);
  const [vocalOnly, setVocalOnly] = useState(false);

  // Estado de generación actual
  const [isGenerating, setIsGenerating] = useState(false);
  const [currentStatus, setCurrentStatus] = useState<string | null>(null);
  const [currentTrack, setCurrentTrack] = useState<HistoryItem | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Historial
  const [history, setHistory] = useState<HistoryItem[]>([]);

  const canSubmit = lyrics.trim().length > 0 || musicStyle.trim().length > 0;

  // ─────────────────────────────────────────────────────────────
  // 1. Cargar historial desde la BD al montar el componente
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    loadHistoryFromDB();
  }, []);

  const loadHistoryFromDB = async () => {
    try {
      console.log("🔄 Cargando historial desde get_tracks.php...");
      const res = await fetch(`${PHP_API_BASE}/get_tracks.php`);

      if (!res.ok) {
        console.error("❌ get_tracks.php status", res.status, res.statusText);
        return;
      }

      const json = await res.json();
      console.log("✅ Respuesta get_tracks.php:", json);

      if (!json.success) {
        console.error("❌ Error loading tracks from DB:", json.error);
        return;
      }

      const items: HistoryItem[] = (json.tracks as any[]).map((row) => ({
        taskId: row.task_id || `db-${row.id}`,
        title: row.title,
        status: "SAVED",
        audioUrl1: row.audio_url_1 || undefined,
        audioUrl2: row.audio_url_2 || undefined,
        coverUrl: row.cover_url || undefined,
        createdAt: row.created_at || new Date().toISOString(),
        lyrics: row.lyrics || undefined,
        musicStyle: row.music_style || undefined,
        rating:
          row.rating !== null && row.rating !== undefined
            ? Number(row.rating)
            : undefined,
      }));

      setHistory(items);

      if (items.length > 0) {
        setCurrentTrack(items[0]);
        setCurrentStatus(items[0].status);
      }
    } catch (err) {
      console.error("❌ Error fetching tracks:", err);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 2. Guardar un track en MySQL (insert_track.php)
  // ─────────────────────────────────────────────────────────────
  const saveTrackToDB = async (track: HistoryItem) => {
    try {
      const payload = {
        title: track.title,
        lyrics: track.lyrics ?? lyrics,
        music_style: track.musicStyle ?? musicStyle,
        audio_url_1: track.audioUrl1 ?? null,
        audio_url_2: track.audioUrl2 ?? null,
        cover_url: track.coverUrl ?? null,
        rating: track.rating ?? 0,
        task_id: track.taskId,
      };

      console.log("📤 Enviando a insert_track.php:", payload);

      const res = await fetch(`${PHP_API_BASE}/insert_track.php`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const text = await res.text();
      console.log("📥 Respuesta cruda insert_track.php:", text);

      let json: any = {};
      try {
        json = JSON.parse(text);
      } catch {
        console.error("❌ No se pudo parsear JSON de insert_track.php");
      }

      if (!res.ok || !json.success) {
        console.error(
          "❌ Error guardando track en la BD:",
          res.status,
          res.statusText,
          json.error || json
        );
      } else {
        console.log("✅ Track guardado en BD, id:", json.insert_id);
      }
    } catch (err) {
      console.error("❌ Error llamando a insert_track.php:", err);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 3. Rating en memoria
  // ─────────────────────────────────────────────────────────────
  const handleRatingChange = (value: number) => {
    if (!currentTrack) return;

    const updatedCurrent: HistoryItem = {
      ...currentTrack,
      rating: value,
    };

    setCurrentTrack(updatedCurrent);
    setHistory((prev) =>
      prev.map((item) =>
        item.taskId === currentTrack.taskId ? { ...item, rating: value } : item
      )
    );

    // aquí en el futuro podríamos llamar a un update_rating.php
  };

  // ─────────────────────────────────────────────────────────────
  // 4. Crear trabajo de música
  // ─────────────────────────────────────────────────────────────
  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!canSubmit) {
      setError("Escribe al menos Lyrics o Music style antes de generar.");
      return;
    }

    try {
      setIsGenerating(true);
      setCurrentStatus("CREATING_JOB");
      setCurrentTrack(null);

      const body = {
        prompt: undefined,
        music_style: musicStyle || undefined,
        lyrics: lyrics || undefined,
        make_instrumental: instrumentalOnly,
        vocal_only: vocalOnly,
        voice_id: undefined,
      };

      console.log("📤 POST /api/music body:", body);

      const res = await fetch(`${API_BASE_URL}/api/music`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(
          errData?.error || `Error creando el trabajo (${res.status})`
        );
      }

      const data = (await res.json()) as CreateMusicResponse;
      console.log("✅ Respuesta /api/music:", data);

      setCurrentStatus("PENDING");
      await pollStatus(data.taskId);
    } catch (err: any) {
      console.error("❌ Error en handleSubmit:", err);
      setError(err.message || "Error inesperado generando la canción.");
      setIsGenerating(false);
      setCurrentStatus(null);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // 5. Polling al backend de MusicGPT
  // ─────────────────────────────────────────────────────────────
  const pollStatus = async (taskId: string) => {
  const maxAttempts = 40;
  let attempts = 0;

  while (attempts < maxAttempts) {
    attempts++;

    console.log(`🔁 Polling intento ${attempts} para taskId=${taskId}`);

    const res = await fetch(`${API_BASE_URL}/api/music/${taskId}`);
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(
        errData?.error || `Error obteniendo estado (${res.status})`
      );
    }

    const data = (await res.json()) as MusicStatusResponse;
    console.log("📥 Respuesta /api/music/:taskId:", data);

    const conv =
      (data as any).conversion ??
      (data.raw && (data.raw as any).conversion) ??
      null;

    const status = conv?.status || data.status || "UNKNOWN";
    setCurrentStatus(status);

    if (status === "COMPLETED" || status === "PARTIAL_COMPLETED") {
      const title =
        conv?.title_1 || conv?.title || `Track ${taskId.slice(0, 6)}`;

      const audio1 =
        conv?.conversion_path_1 ||
        conv?.audio_url ||
        data.audio_url ||
        undefined;
      const audio2 = conv?.conversion_path_2 || undefined;

      const cover =
        conv?.album_cover_thumbnail || conv?.album_cover_path || undefined;

      const item: HistoryItem = {
        taskId,
        title,
        status,
        audioUrl1: audio1,
        audioUrl2: audio2,
        coverUrl: cover,
        createdAt: conv?.createdAt || new Date().toISOString(),
        lyrics: conv?.lyrics_1 || conv?.lyrics || lyrics || undefined,
        musicStyle: conv?.music_style || musicStyle || undefined,
        rating: undefined,
      };

      console.log("🎵 Track completado:", item);

      // 1) Lo ponemos como track actual
      setCurrentTrack(item);

      // 2) Lo metemos al historial en memoria
      setHistory((prev) => [item, ...prev]);

      // 3) Lo guardamos en la BD (no toca el currentTrack)
      await saveTrackToDB(item);

      // 🔴 IMPORTANTE: ya NO llamamos a loadHistoryFromDB() aquí,
      // para que el track actual siga siendo el recién generado.
      // Si quieres recargar desde la BD, hazlo solo al recargar la página.

      setIsGenerating(false);
      return;
    }

    if (status === "FAILED" || status === "ERROR") {
      throw new Error(data.status_msg || "La generación falló.");
    }

    // esperar 5s antes del siguiente intento
    await new Promise((r) => setTimeout(r, 5000));
  }

  throw new Error("Timeout esperando que termine la generación.");
};


  // ─────────────────────────────────────────────────────────────
  // 6. Seleccionar canción desde el historial
  // ─────────────────────────────────────────────────────────────
  const handleSelectHistory = (item: HistoryItem) => {
    setCurrentTrack(item);
    setCurrentStatus(item.status);
    setError(null);
  };

  // ─────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────
  return (
    <div className="musicgpt-container">
      {/* Foquito toggle theme */}
      <button
        type="button"
        className="theme-toggle"
        onClick={toggleTheme}
        aria-label="Cambiar tema claro/oscuro"
      >
        {theme === "dark" ? <FiSun /> : <FiMoon />}
      </button>

      {/* Columna izquierda: Lyrics + Music style */}
      <div className="musicgpt-left">
        <h1 className="musicgpt-title">MusicGPT – Demo</h1>
        <p className="musicgpt-subtitle">
          Genera una canción usando letras y un estilo musical. 🎵
        </p>

        <form onSubmit={handleSubmit} className="musicgpt-form">
          {/* Lyrics */}
          <div className="field">
            <label className="field-label">Lyrics</label>
            <textarea
              className="field-textarea"
              placeholder="Escribe aquí la letra completa o una idea base para la canción..."
              value={lyrics}
              onChange={(e) => setLyrics(e.target.value)}
              rows={7}
            />
          </div>

          {/* Music style */}
          <div className="field">
            <label className="field-label">Music style</label>
            <input
              className="field-input"
              type="text"
              placeholder='Ejemplo: "latin pop romántico, 95bpm, guitarras acústicas, balada emotiva"'
              value={musicStyle}
              onChange={(e) => setMusicStyle(e.target.value)}
            />
          </div>

          {/* Opciones extra */}
          <div className="field field-inline">
            <label className="checkbox">
              <input
                type="checkbox"
                checked={instrumentalOnly}
                onChange={(e) => setInstrumentalOnly(e.target.checked)}
              />
              <span>Instrumental only</span>
            </label>

            <label className="checkbox">
              <input
                type="checkbox"
                checked={vocalOnly}
                onChange={(e) => setVocalOnly(e.target.checked)}
              />
              <span>Vocal only</span>
            </label>
          </div>

          {/* Botón + estado */}
          <div className="actions-row">
            <button
              type="submit"
              className="btn-generate"
              disabled={!canSubmit || isGenerating}
            >
              {isGenerating ? "Generating..." : "Generate"}
            </button>

            {currentStatus && (
              <span className="status-pill">
                Status: <strong>{currentStatus}</strong>
              </span>
            )}
          </div>

          {error && <div className="error-box">{error}</div>}
        </form>

        {/* Resultado actual */}
        {currentTrack && (
          <div className="current-track-card">
            <div className="current-track-info">
              {currentTrack.coverUrl && (
                <img
                  src={currentTrack.coverUrl}
                  alt={currentTrack.title}
                  className="cover-image-lg"
                />
              )}
              <div>
                <h2>{currentTrack.title}</h2>
                <p className="track-meta">
                  Task ID: <code>{currentTrack.taskId}</code>
                </p>
              </div>
            </div>

            {/* Rating */}
            <div className="audio-block">
              <p className="audio-label">Rating</p>
              <div className="rating-stars">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    className={
                      star <= (currentTrack.rating ?? 0)
                        ? "star star-active"
                        : "star"
                    }
                    onClick={() => handleRatingChange(star)}
                    aria-label={`Puntuar con ${star} estrellas`}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>

            {/* Audios */}
            {currentTrack.audioUrl1 && (
              <div className="audio-block">
                <p className="audio-label">Version 1</p>
                <audio controls src={currentTrack.audioUrl1}>
                  Your browser does not support the audio element.
                </audio>
              </div>
            )}

            {currentTrack.audioUrl2 && (
              <div className="audio-block">
                <p className="audio-label">Version 2</p>
                <audio controls src={currentTrack.audioUrl2}>
                  Your browser does not support the audio element.
                </audio>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Columna derecha: Historial */}
      <div className="musicgpt-right">
        <div className="history-header">
          <h2>History</h2>
          <span className="history-count">{history.length} tracks</span>
        </div>

        {history.length === 0 && (
          <p className="history-empty">
            Aún no has generado canciones. Cuando generes una, aparecerá aquí. 🎧
          </p>
        )}

        <ul className="history-list">
          {history.map((item) => (
            <li
              key={item.taskId}
              className={`history-item ${
                currentTrack?.taskId === item.taskId ? "history-item-active" : ""
              }`}
              onClick={() => handleSelectHistory(item)}
            >
              {item.coverUrl && (
                <img
                  src={item.coverUrl}
                  alt={item.title}
                  className="cover-image-sm"
                />
              )}
              <div className="history-text">
                <div className="history-title">{item.title}</div>
                <div className="history-meta">
                  <span>{item.status}</span>
                  {typeof item.rating === "number" && (
                    <span> · ⭐ {item.rating}/5</span>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

export default MusicGenerator;
