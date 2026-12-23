"use client";

import { useRef, useState, useEffect } from "react";
import {
  Camera,
  Video,
  QrCode,
  MapPin,
  Loader2,
  ShieldAlert,
  CheckCircle2,
  RefreshCw,
  Square,
} from "lucide-react";

/**
 * Anti-gallery Live Camera Capture component.
 * - Photo mode: getUserMedia + pixel-level GPS & IST timestamp watermark burned onto image
 * - Video mode: getUserMedia + MediaRecorder live video capture (no gallery upload)
 * - QR Scanner: BarcodeDetector live camera Seal QR scan
 */
export default function LiveCameraCapture({
  orderId,
  checkpointStage = "PRE_DISPATCH_QC",
  requireWeight = false,
  requireSeal = false,
  allowVideo = false,
  onSuccess,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const qrTimerRef = useRef(null);

  const [mode, setMode] = useState("PHOTO"); // "PHOTO" | "VIDEO"
  const [cameraActive, setCameraActive] = useState(false);
  const [recording, setRecording] = useState(false);
  const [scanningQr, setScanningQr] = useState(false);
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [gps, setGps] = useState(() => ({
    lat: 0,
    lng: 0,
    status:
      typeof navigator !== "undefined" && navigator.geolocation
        ? "Locating..."
        : "GPS unavailable (requires HTTPS/localhost)",
  }));
  const [weightKg, setWeightKg] = useState("");
  const [sealCode, setSealCode] = useState("");
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const refreshGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setGps({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          status: `${pos.coords.latitude.toFixed(4)}, ${pos.coords.longitude.toFixed(4)}`,
        }),
      () => setGps({ lat: 0, lng: 0, status: "GPS unavailable (server timestamp active)" }),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  useEffect(() => {
    refreshGps();
    return () => {
      if (qrTimerRef.current) clearInterval(qrTimerRef.current);
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const stopStream = () => {
    if (qrTimerRef.current) {
      clearInterval(qrTimerRef.current);
      qrTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setScanningQr(false);
  };

  const startCamera = async (forQrScan = false) => {
    setError("");
    refreshGps();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: mode === "VIDEO" && !forQrScan,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setScanningQr(forQrScan);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 50);

      if (forQrScan) {
        if (typeof window !== "undefined" && "BarcodeDetector" in window) {
          const detector = new window.BarcodeDetector({ formats: ["qr_code", "code_128"] });
          qrTimerRef.current = setInterval(async () => {
            if (!videoRef.current || videoRef.current.readyState < 2) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes.length > 0 && codes[0].rawValue) {
                setSealCode(codes[0].rawValue.trim().toUpperCase());
                stopStream();
              }
            } catch {
              // ignore frame decode error
            }
          }, 400);
        } else {
          setError("Live QR BarcodeDetector is not supported in this browser; enter Seal Code manually.");
          stopStream();
        }
      }
    } catch {
      setError("Live camera permission is required (gallery uploads are blocked).");
    }
  };

  const takeSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    const w = video.videoWidth || 1280;
    const h = video.videoHeight || 720;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, w, h);

    // Pixel-level GPS + Master Clock Watermark burned onto image
    const istNow = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
    const stamp = `KRISLUXECO VERIFIED  |  ${istNow} IST  |  GPS: ${gps.lat.toFixed(4)}, ${gps.lng.toFixed(4)}${sealCode ? `  |  SEAL: ${sealCode}` : ""}`;
    const barH = Math.max(32, Math.round(h * 0.06));
    ctx.fillStyle = "rgba(13, 20, 15, 0.82)";
    ctx.fillRect(0, h - barH, w, barH);
    ctx.fillStyle = "#C29B5D";
    ctx.font = `bold ${Math.max(12, Math.round(barH * 0.42))}px monospace`;
    ctx.fillText(stamp, 14, h - Math.round(barH * 0.34));

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setCapturedBlob(blob);
        setPreviewUrl(URL.createObjectURL(blob));
        stopStream();
      },
      "image/jpeg",
      0.9
    );
  };

  const startVideoRecording = () => {
    if (!streamRef.current || typeof MediaRecorder === "undefined") {
      setError("Live video recording is not supported in this browser.");
      return;
    }
    chunksRef.current = [];
    const recorder = new MediaRecorder(streamRef.current, { mimeType: "video/webm" });
    recorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: "video/webm" });
      setCapturedBlob(blob);
      setPreviewUrl(URL.createObjectURL(blob));
      setRecording(false);
      stopStream();
    };
    recorderRef.current = recorder;
    recorder.start();
    setRecording(true);
  };

  const stopVideoRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!capturedBlob) {
      setError("Capture a live photo or video first.");
      return;
    }
    setUploading(true);
    setError("");
    setResult(null);

    try {
      const fd = new FormData();
      fd.append("orderId", orderId);
      fd.append("checkpointStage", checkpointStage);
      fd.append("mediaType", mode);
      fd.append("gpsLat", String(gps.lat));
      fd.append("gpsLng", String(gps.lng));
      fd.append("isLiveCapture", "true");
      if (weightKg) fd.append("recordedWeightKg", weightKg);
      if (sealCode) fd.append("scannedSealCode", sealCode);
      if (notes) fd.append("notes", notes);
      const ext = mode === "VIDEO" ? "webm" : "jpg";
      const mime = mode === "VIDEO" ? "video/webm" : "image/jpeg";
      fd.append("file", new File([capturedBlob], `live-qc-${Date.now()}.${ext}`, { type: mime }));

      const res = await fetch("/api/qc/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Upload failed");

      setResult(data);
      if (onSuccess) onSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <form onSubmit={handleUpload} className="space-y-4 p-4 bg-[#FAF7F2] border border-[#E8DDD0] rounded-xl">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-bold uppercase tracking-wider text-[#1C1C1A]">
          Live Camera Proof ({checkpointStage.replace(/_/g, " ")})
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] text-[#4A6741] font-mono">
          <MapPin size={12} /> {gps.status}
        </span>
      </div>

      {allowVideo && (
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              setMode("PHOTO");
              setPreviewUrl("");
              setCapturedBlob(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border ${
              mode === "PHOTO" ? "bg-[#1C1C1A] text-white border-[#1C1C1A]" : "bg-white text-[#6B6560] border-[#E8DDD0]"
            }`}
          >
            <Camera size={13} /> Live Photo
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("VIDEO");
              setPreviewUrl("");
              setCapturedBlob(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 border ${
              mode === "VIDEO" ? "bg-[#1C1C1A] text-white border-[#1C1C1A]" : "bg-white text-[#6B6560] border-[#E8DDD0]"
            }`}
          >
            <Video size={13} /> Live Unboxing Video
          </button>
        </div>
      )}

      {!cameraActive && !previewUrl && (
        <button
          type="button"
          onClick={() => startCamera(false)}
          className="w-full py-8 border-2 border-dashed border-[#C29B5D]/50 rounded-xl flex flex-col items-center justify-center gap-2 text-xs font-semibold text-[#1C1C1A] hover:bg-white transition-colors"
        >
          {mode === "VIDEO" ? <Video size={24} className="text-[#C29B5D]" /> : <Camera size={24} className="text-[#C29B5D]" />}
          <span>Open Live Camera ({mode === "VIDEO" ? "Video" : "Photo"} · Gallery Blocked)</span>
        </button>
      )}

      {cameraActive && (
        <div className="space-y-2">
          <video ref={videoRef} autoPlay playsInline muted className="w-full rounded-xl bg-black max-h-64 object-cover" />
          {scanningQr ? (
            <button
              type="button"
              onClick={stopStream}
              className="w-full py-2 bg-[#1C1C1A] text-white text-xs font-bold uppercase rounded-lg"
            >
              Cancel QR Scan
            </button>
          ) : mode === "PHOTO" ? (
            <button
              type="button"
              onClick={takeSnapshot}
              className="w-full py-2.5 bg-[#C29B5D] text-[#0D140F] font-bold text-xs uppercase tracking-wider rounded-lg"
            >
              Capture Watermarked Live Photo
            </button>
          ) : recording ? (
            <button
              type="button"
              onClick={stopVideoRecording}
              className="w-full py-2.5 bg-rose-600 text-white font-bold text-xs uppercase tracking-wider rounded-lg inline-flex items-center justify-center gap-2"
            >
              <Square size={13} /> Stop Recording
            </button>
          ) : (
            <button
              type="button"
              onClick={startVideoRecording}
              className="w-full py-2.5 bg-[#C29B5D] text-[#0D140F] font-bold text-xs uppercase tracking-wider rounded-lg inline-flex items-center justify-center gap-2"
            >
              <Video size={14} /> Start Live Video Recording
            </button>
          )}
        </div>
      )}

      {previewUrl && (
        <div className="space-y-2">
          {mode === "VIDEO" ? (
            <video src={previewUrl} controls className="w-full max-h-56 rounded-xl border border-[#E8DDD0] bg-black" />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={previewUrl} alt="Live capture preview" className="w-full max-h-56 object-cover rounded-xl border border-[#E8DDD0]" />
          )}
          <button
            type="button"
            onClick={() => {
              setPreviewUrl("");
              setCapturedBlob(null);
              startCamera(false);
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[#4A6741] font-semibold hover:underline"
          >
            <RefreshCw size={12} /> Retake Live {mode === "VIDEO" ? "Video" : "Photo"}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[10px] font-mono uppercase tracking-wider text-[#6B6560] mb-1">
            Scale Weight (kg) {requireWeight ? "*" : "(Optional)"}
          </label>
          <input
            type="number"
            step="0.01"
            required={requireWeight}
            value={weightKg}
            onChange={(e) => setWeightKg(e.target.value)}
            placeholder="e.g. 24.50"
            className="w-full text-xs px-3 py-2 bg-white border border-[#E8DDD0] rounded-lg"
          />
        </div>
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-[10px] font-mono uppercase tracking-wider text-[#6B6560]">
              Tamper Seal QR / Code {requireSeal ? "*" : "(Optional)"}
            </label>
            <button
              type="button"
              onClick={() => startCamera(true)}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-[#4A6741] hover:underline"
            >
              <QrCode size={11} /> Scan QR
            </button>
          </div>
          <input
            type="text"
            required={requireSeal}
            value={sealCode}
            onChange={(e) => setSealCode(e.target.value)}
            placeholder="e.g. SEAL-AB12CD"
            className="w-full text-xs px-3 py-2 bg-white border border-[#E8DDD0] rounded-lg uppercase font-mono"
          />
        </div>
      </div>

      <input
        type="text"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Inspection notes (optional)..."
        className="w-full text-xs px-3 py-2 bg-white border border-[#E8DDD0] rounded-lg"
      />

      {error && <p className="text-xs text-rose-600 font-medium">{error}</p>}

      {result && (
        <div
          className={`p-3 rounded-lg text-xs flex items-start gap-2 ${
            result.redAlert
              ? "bg-rose-50 border border-rose-300 text-rose-800"
              : "bg-emerald-50 border border-emerald-200 text-emerald-800"
          }`}
        >
          {result.redAlert ? <ShieldAlert size={16} className="shrink-0 mt-0.5" /> : <CheckCircle2 size={16} className="shrink-0 mt-0.5" />}
          <div>
            <p className="font-bold">{result.message}</p>
            {result.record?.sha256Checksum && (
              <p className="font-mono text-[10px] mt-1 break-all">
                SHA-256: {result.record.sha256Checksum}
              </p>
            )}
          </div>
        </div>
      )}

      <button
        type="submit"
        disabled={uploading || !capturedBlob}
        className="w-full py-2.5 bg-[#4A6741] hover:bg-[#3d5636] text-white text-xs font-bold uppercase tracking-wider rounded-lg disabled:opacity-50 inline-flex items-center justify-center gap-2"
      >
        {uploading && <Loader2 size={14} className="animate-spin" />}
        Vault Live Proof (SHA-256)
      </button>
    </form>
  );
}
