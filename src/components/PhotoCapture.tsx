"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Upload, Trash2, UserRound, Fingerprint, ScanFace } from "lucide-react";
import { Button, Modal, ErrorNote, cn } from "@/components/ui";
import { useI18n } from "@/components/lang";

/** Compress any image data URL to a compact JPEG (max 520px edge). */
function compressImage(dataUrl: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, 520 / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Canvas unavailable"));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", 0.82));
    };
    img.onerror = () => reject(new Error("Unsupported image file"));
    img.src = dataUrl;
  });
}

export default function PhotoCapture({
  label,
  kind,
  value,
  onChange,
  disabled,
}: {
  label: string;
  kind: "photo" | "face" | "thumb";
  value: string;
  onChange: (dataUrl: string) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const [camOpen, setCamOpen] = useState(false);
  const [camError, setCamError] = useState("");
  const [busy, setBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const stopStream = () => {
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
  };

  useEffect(() => {
    if (!camOpen) {
      stopStream();
      return;
    }
    let cancelled = false;
    setCamError("");
    navigator.mediaDevices
      ?.getUserMedia({
        video: { facingMode: kind === "thumb" ? "environment" : "user", width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false,
      })
      .then((stream) => {
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      })
      .catch(() => setCamError(t("vf.cameraUnavailable")));
    return () => {
      cancelled = true;
      stopStream();
    };
  }, [camOpen, kind, t]);

  const capture = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    setBusy(true);
    try {
      const scale = Math.min(1, 520 / Math.max(video.videoWidth, video.videoHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(video.videoWidth * scale);
      canvas.height = Math.round(video.videoHeight * scale);
      canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
      onChange(canvas.toDataURL("image/jpeg", 0.82));
      setCamOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const onFile = (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        onChange(await compressImage(String(reader.result)));
      } catch {
        setCamError(t("vf.cameraUnavailable"));
      } finally {
        setBusy(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const placeholderIcon =
    kind === "thumb" ? <Fingerprint className="h-10 w-10" /> : kind === "face" ? <ScanFace className="h-10 w-10" /> : <UserRound className="h-10 w-10" />;

  return (
    <div>
      <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</span>
      <div
        className={cn(
          "relative flex items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-slate-50",
          kind === "photo" ? "aspect-[3/4] w-32" : "aspect-square w-32",
        )}
      >
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={value} alt={label} className="h-full w-full object-cover" />
        ) : (
          <span className="text-slate-300">{placeholderIcon}</span>
        )}
        {busy && <span className="absolute inset-0 flex items-center justify-center bg-white/60 text-xs font-semibold text-brand-700">{t("c.processing")}</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Button type="button" variant="secondary" size="sm" onClick={() => setCamOpen(true)} disabled={disabled}>
          <Camera className="h-3.5 w-3.5" /> {t("c.camera")}
        </Button>
        <Button type="button" variant="secondary" size="sm" onClick={() => fileRef.current?.click()} disabled={disabled}>
          <Upload className="h-3.5 w-3.5" /> {t("c.upload")}
        </Button>
        {value && (
          <Button type="button" variant="ghost" size="sm" onClick={() => onChange("")} disabled={disabled} aria-label={`${t("c.remove")} ${label}`}>
            <Trash2 className="h-3.5 w-3.5 text-rose-500" />
          </Button>
        )}
      </div>
      <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ""; }} />

      <Modal open={camOpen} onClose={() => setCamOpen(false)} title={`${t("vf.captureTitle")} — ${label}`}>
        {camError ? (
          <ErrorNote>{camError}</ErrorNote>
        ) : (
          <video ref={videoRef} playsInline muted className="aspect-video w-full rounded-xl bg-brand-950 object-cover" />
        )}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setCamOpen(false)}>{t("c.cancel")}</Button>
          <Button onClick={capture} loading={busy} disabled={Boolean(camError)}>
            <Camera className="h-4 w-4" /> {t("c.capture")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}
