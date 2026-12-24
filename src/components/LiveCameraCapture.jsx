"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, Video, QrCode, MapPin, Loader2, ShieldAlert, CheckCircle2, RefreshCw, Square } from "lucide-react";
import { serverNow } from "@/lib/useServerClock";

const MAX_VIDEO_SECONDS = 40; // keeps the file under the 4 MB upload limit
const MAX_SIDE = 1600;

const videoMime = () =>
  ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"].find((m) => window.MediaRecorder?.isTypeSupported?.(m)) || "";

const field = "w-full text-base sm:text-sm px-3 py-2.5 bg-white border border-[#E8DDD0] rounded-lg text-[#1C1C1A]";

/**
 * Live camera evidence. There is no file picker: the server issues a single-use
 * session when the camera opens and refuses uploads without one.
 *
 * sessionUrl / uploadUrl let the driver page use its own token-protected routes.
 */
export default function LiveCameraCapture({
  orderId,
  checkpointStage,
  mode = "PHOTO", // or "VIDEO"
  requireWeight = false,
  requireSeal = false,
  requireReceiver = false,
  sessionUrl = "/api/qc/session",
  uploadUrl = "/api/qc/upload",
  submitLabel = "Submit",
  onSuccess,
}) {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const rafRef = useRef(0);
  const timerRef = useRef(null);
  const scanRef = useRef(false);
  const tokenRef = useRef("");
  const gpsRef = useRef(null);

  const [camera, setCamera] = useState("off"); // off | live | recording | scan
  const [seconds, setSeconds] = useState(0);
  const [captured, setCaptured] = useState(null); // { blob, url }
  const [gpsState, setGpsState] = useState("idle"); // idle | locating | ok | error
  const [weight, setWeight] = useState("");
  const [seal, setSeal] = useState("");
  const [notes, setNotes] = useState("");
  const [receivedBy, setReceivedBy] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const stopStream = useCallback(() => {
    scanRef.current = false;
    cancelAnimationFrame(rafRef.current);
    clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCamera("off");
  }, []);

  useEffect(
    () => () => {
      scanRef.current = false;
      cancelAnimationFrame(rafRef.current);
      clearInterval(timerRef.current);
      if (recorderRef.current?.state === "recording") {
        recorderRef.current.onstop = null;
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    },
    []
  );
  useEffect(() => () => { if (captured) URL.revokeObjectURL(captured.url); }, [captured]);

  const locate = () =>
    new Promise((resolve) => {
      if (!navigator.geolocation) {
        setGpsState("error");
        return resolve(null);
      }
      setGpsState("locating");
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          gpsRef.current = { lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy };
          setGpsState("ok");
          resolve(gpsRef.current);
        },
        () => {
          setGpsState("error");
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });

  const openStream = async (audio) => {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error("This browser cannot open the camera. Use Chrome or Safari on your phone.");
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio,
      });
    } catch {
      throw new Error("Camera access is blocked. Allow the camera in your browser settings and try again.");
    }
    streamRef.current = stream;
    const el = videoRef.current;
    el.srcObject = stream;
    await el.play().catch(() => {});
  };

  const startCamera = async () => {
    setError("");
    setResult(null);
    setCaptured(null);
    setBusy(true);
    try {
      const res = await fetch(sessionUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId, checkpointStage }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start the camera session.");
      tokenRef.current = data.captureToken;
      locate();
      await openStream(mode === "VIDEO");
      setCamera("live");
    } catch (err) {
      stopStream();
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const scanSeal = async () => {
    setError("");
    try {
      await openStream(false);
      setCamera("scan");
      const { default: jsQR } = await import("jsqr");
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      scanRef.current = true;
      const tick = () => {
        if (!scanRef.current) return;
        const v = videoRef.current;
        if (v?.readyState >= 2 && v.videoWidth) {
          const k = Math.min(1, 640 / v.videoWidth);
          canvas.width = v.videoWidth * k;
          canvas.height = v.videoHeight * k;
          ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
          const code = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height);
          if (code?.data) {
            setSeal(code.data.trim().toUpperCase().slice(0, 60));
            return stopStream();
          }
        }
        setTimeout(tick, 200);
      };
      tick();
    } catch (err) {
      stopStream();
      setError(err.message);
    }
  };

  const takePhoto = () => {
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    const k = Math.min(1, MAX_SIDE / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = v.videoWidth * k;
    canvas.height = v.videoHeight * k;
    canvas.getContext("2d").drawImage(v, 0, 0, canvas.width, canvas.height);
    // The server burns the trusted time and GPS stamp into the photo.
    canvas.toBlob(
      (blob) => {
        if (blob) setCaptured({ blob, url: URL.createObjectURL(blob) });
        stopStream();
      },
      "image/jpeg",
      0.88
    );
  };

  const startRecording = () => {
    const mimeType = videoMime();
    if (!mimeType) return setError("This browser cannot record video. Use Chrome or Safari on your phone.");
    const v = videoRef.current;
    if (!v?.videoWidth) return;
    // Record a canvas so the time and GPS stamp is part of every video frame.
    const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round((v.videoWidth * k) / 2) * 2;
    canvas.height = Math.round((v.videoHeight * k) / 2) * 2;
    const ctx = canvas.getContext("2d");
    const draw = () => {
      ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
      const g = gpsRef.current;
      ctx.fillStyle = "rgba(13,20,15,0.85)";
      ctx.fillRect(0, canvas.height - 34, canvas.width, 34);
      ctx.fillStyle = "#F2D49B";
      ctx.font = "bold 12px monospace";
      ctx.fillText(`KRISLUXECO ${new Date(serverNow()).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`, 8, canvas.height - 20);
      ctx.fillText(g ? `GPS ${g.lat.toFixed(5)}, ${g.lng.toFixed(5)}` : "GPS locating", 8, canvas.height - 6);
      rafRef.current = requestAnimationFrame(draw);
    };
    draw();
    const out = canvas.captureStream(20);
    streamRef.current.getAudioTracks().forEach((t) => out.addTrack(t));

    const chunks = [];
    const recorder = new MediaRecorder(out, { mimeType, videoBitsPerSecond: 600_000, audioBitsPerSecond: 32_000 });
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = () => {
      const blob = new Blob(chunks, { type: mimeType.split(";")[0] });
      setCaptured({ blob, url: URL.createObjectURL(blob) });
      stopStream();
    };
    recorderRef.current = recorder;
    recorder.start(1000);
    setSeconds(0);
    setCamera("recording");
    const began = Date.now();
    timerRef.current = setInterval(() => {
      const s = Math.floor((Date.now() - began) / 1000);
      setSeconds(s);
      if (s >= MAX_VIDEO_SECONDS && recorder.state === "recording") recorder.stop();
    }, 500);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!captured) return setError(mode === "VIDEO" ? "Record the video first." : "Take the photo first.");
    setBusy(true);
    setError("");
    try {
      const gps = gpsRef.current || (await locate());
      if (!gps) throw new Error("Location is required. Turn on GPS, allow location access and press submit again.");
      const fd = new FormData();
      fd.append("orderId", orderId);
      fd.append("checkpointStage", checkpointStage);
      fd.append("captureToken", tokenRef.current);
      fd.append("gpsLat", gps.lat);
      fd.append("gpsLng", gps.lng);
      fd.append("gpsAccuracy", gps.accuracy || "");
      fd.append("recordedWeightKg", weight);
      fd.append("scannedSealCode", seal.trim());
      fd.append("notes", notes);
      if (requireReceiver) fd.append("receivedBy", receivedBy.trim());
      fd.append("file", captured.blob, "live-capture");
      const res = await fetch(uploadUrl, { method: "POST", body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Upload failed. Please try again.");
      setResult(data);
      setCaptured(null);
      onSuccess?.(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  if (result) {
    return (
      <div
        role="status"
        className={`p-4 rounded-xl text-sm flex items-start gap-2.5 border ${
          result.redAlert ? "bg-rose-50 border-rose-300 text-rose-800" : "bg-emerald-50 border-emerald-200 text-emerald-800"
        }`}
      >
        {result.redAlert ? <ShieldAlert size={18} className="shrink-0" /> : <CheckCircle2 size={18} className="shrink-0" />}
        <p className="font-medium">{result.message}</p>
      </div>
    );
  }

  const isVideo = mode === "VIDEO";
  const showViewfinder = camera !== "off";
  return (
    <form onSubmit={submit} className="space-y-4 p-4 bg-[#FAF7F2] border border-[#E8DDD0] rounded-xl text-[#1C1C1A]">
      <div className={showViewfinder ? "space-y-3" : "hidden"}>
        <video ref={videoRef} playsInline muted className="w-full rounded-xl bg-black max-h-96 object-contain" />
        {camera === "scan" && (
          <>
            <p className="text-sm text-center">Point the camera at the QR code on the seal label.</p>
            <button type="button" onClick={stopStream} className="w-full py-3 bg-white border border-[#E8DDD0] text-sm font-semibold rounded-lg">Cancel scan</button>
          </>
        )}
        {camera === "live" && (
          <button type="button" onClick={isVideo ? startRecording : takePhoto} className="w-full py-3 bg-[#C29B5D] text-[#0D140F] text-sm font-bold rounded-lg inline-flex items-center justify-center gap-2">
            {isVideo ? <Video size={16} /> : <Camera size={16} />} {isVideo ? "Start recording" : "Take photo"}
          </button>
        )}
        {camera === "recording" && (
          <button type="button" onClick={() => recorderRef.current?.stop()} className="w-full py-3 bg-rose-600 text-white text-sm font-bold rounded-lg inline-flex items-center justify-center gap-2">
            <Square size={14} /> Stop recording ({seconds}s of {MAX_VIDEO_SECONDS}s)
          </button>
        )}
      </div>

      {!showViewfinder && !captured && (
        <button type="button" disabled={busy} onClick={startCamera} className="w-full py-8 border-2 border-dashed border-[#C29B5D]/60 rounded-xl flex flex-col items-center gap-2 text-sm font-semibold hover:bg-white disabled:opacity-60">
          {busy ? <Loader2 size={24} className="animate-spin text-[#C29B5D]" /> : isVideo ? <Video size={24} className="text-[#C29B5D]" /> : <Camera size={24} className="text-[#C29B5D]" />}
          {isVideo ? "Open camera to record video" : "Open camera to take photo"}
          <span className="text-xs font-normal text-[#6B6560]">Live camera only. Gallery files are not accepted.</span>
        </button>
      )}

      {captured && (
        <div className="space-y-2">
          {isVideo ? (
            <video src={captured.url} controls playsInline className="w-full max-h-80 rounded-xl bg-black" />
          ) : (
            /* eslint-disable-next-line @next/next/no-img-element */
            <img src={captured.url} alt="Photo you just took" className="w-full max-h-80 object-contain rounded-xl bg-black" />
          )}
          <button type="button" onClick={startCamera} className="inline-flex items-center gap-1.5 text-sm text-[#4A6741] font-semibold hover:underline">
            <RefreshCw size={14} /> {isVideo ? "Record again" : "Take again"}
          </button>
        </div>
      )}

      {(requireWeight || requireSeal) && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {requireWeight && (
            <label className="text-sm font-medium space-y-1">
              <span>Weight on scale (kg)</span>
              <input type="number" inputMode="decimal" step="0.001" min="0.001" required value={weight} onChange={(e) => setWeight(e.target.value)} placeholder="24.5" className={field} />
            </label>
          )}
          {requireSeal && (
            <div className="text-sm font-medium space-y-1">
              <div className="flex items-center justify-between">
                <label htmlFor={`seal-${orderId}`}>Seal code</label>
                <button type="button" onClick={scanSeal} disabled={showViewfinder} className="inline-flex items-center gap-1 text-[#4A6741] font-semibold hover:underline disabled:opacity-40">
                  <QrCode size={14} /> Scan QR
                </button>
              </div>
              <input id={`seal-${orderId}`} required value={seal} onChange={(e) => setSeal(e.target.value.toUpperCase())} placeholder="SEAL-…" autoComplete="off" className={`${field} font-mono`} />
            </div>
          )}
        </div>
      )}

      {requireReceiver && (
        <label className="block text-sm font-medium space-y-1">
          <span>Received by (name)</span>
          <input required minLength={2} maxLength={80} value={receivedBy} onChange={(e) => setReceivedBy(e.target.value)} autoComplete="off" className={field} />
        </label>
      )}

      <label className="block text-sm font-medium space-y-1">
        <span>Notes (optional)</span>
        <input value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} className={field} />
      </label>

      {gpsState !== "idle" && (
        <p className={`text-xs inline-flex items-center gap-1.5 ${gpsState === "error" ? "text-rose-700" : "text-[#6B6560]"}`}>
          <MapPin size={13} />
          {{ locating: "Finding your location…", ok: "Location found", error: "Location is off. Turn on GPS and allow access." }[gpsState]}
        </p>
      )}
      {error && <p role="alert" className="text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3">{error}</p>}

      <button type="submit" disabled={busy || !captured} className="w-full py-3 bg-[#4A6741] hover:bg-[#3d5636] text-white text-sm font-bold rounded-lg disabled:opacity-50 inline-flex items-center justify-center gap-2">
        {busy && captured && <Loader2 size={15} className="animate-spin" />} {submitLabel}
      </button>
    </form>
  );
}
