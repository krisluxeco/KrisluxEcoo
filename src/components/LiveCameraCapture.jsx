"use client";

import { useRef, useState, useEffect } from "react";
import { Camera, MapPin, Loader2, ShieldAlert, CheckCircle2, RefreshCw } from "lucide-react";

/**
 * Anti-gallery Live Camera Capture component.
 * Uses getUserMedia (gallery/file picker strictly disabled) + live GPS coordinates.
 */
export default function LiveCameraCapture({
  orderId,
  checkpointStage = "PRE_DISPATCH_QC",
  requireWeight = false,
  requireSeal = false,
  onSuccess,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [capturedBlob, setCapturedBlob] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [gps, setGps] = useState({ lat: 0, lng: 0, status: "Locating..." });
  const [weightKg, setWeightKg] = useState("");
  const [sealCode, setSealCode] = useState("");
  const [notes, setNotes] = useState("");
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (navigator.geolocation) {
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
    }
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) videoRef.current.srcObject = stream;
      }, 50);
    } catch {
      setError("Live camera permission is required (gallery uploads are blocked).");
    }
  };

  const takeSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setCapturedBlob(blob);
        setPreviewUrl(URL.createObjectURL(blob));
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((t) => t.stop());
        }
        setCameraActive(false);
      },
      "image/jpeg",
      0.9
    );
  };

  const handleUpload = async (e) => {
    e.preventDefault();
    if (!capturedBlob) {
      setError("Capture a live photo first.");
      return;
    }
    setUploading(true);
    setError("");
    setResult(null);

    try {
      const fd = new FormData();
      fd.append("orderId", orderId);
      fd.append("checkpointStage", checkpointStage);
      fd.append("mediaType", "PHOTO");
      fd.append("gpsLat", String(gps.lat));
      fd.append("gpsLng", String(gps.lng));
      fd.append("isLiveCapture", "true");
      if (weightKg) fd.append("recordedWeightKg", weightKg);
      if (sealCode) fd.append("scannedSealCode", sealCode);
      if (notes) fd.append("notes", notes);
      fd.append("file", new File([capturedBlob], `live-qc-${Date.now()}.jpg`, { type: "image/jpeg" }));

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

      {!cameraActive && !previewUrl && (
        <button
          type="button"
          onClick={startCamera}
          className="w-full py-8 border-2 border-dashed border-[#C29B5D]/50 rounded-xl flex flex-col items-center justify-center gap-2 text-xs font-semibold text-[#1C1C1A] hover:bg-white transition-colors"
        >
          <Camera size={24} className="text-[#C29B5D]" />
          <span>Open Live Camera (Gallery Blocked)</span>
        </button>
      )}

      {cameraActive && (
        <div className="space-y-2">
          <video ref={videoRef} autoPlay playsInline className="w-full rounded-xl bg-black max-h-64 object-cover" />
          <button
            type="button"
            onClick={takeSnapshot}
            className="w-full py-2.5 bg-[#C29B5D] text-[#0D140F] font-bold text-xs uppercase tracking-wider rounded-lg"
          >
            Capture Live Proof
          </button>
        </div>
      )}

      {previewUrl && (
        <div className="space-y-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={previewUrl} alt="Live capture preview" className="w-full max-h-56 object-cover rounded-xl border border-[#E8DDD0]" />
          <button
            type="button"
            onClick={() => {
              setPreviewUrl("");
              setCapturedBlob(null);
              startCamera();
            }}
            className="inline-flex items-center gap-1.5 text-xs text-[#4A6741] font-semibold hover:underline"
          >
            <RefreshCw size={12} /> Retake Live Photo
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
          <label className="block text-[10px] font-mono uppercase tracking-wider text-[#6B6560] mb-1">
            Tamper Seal QR / Code {requireSeal ? "*" : "(Optional)"}
          </label>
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
