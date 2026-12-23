import React, { useEffect, useRef, useState } from "react";
import { useApp } from "../context/AppContext";

export default function CameraCapture({ onCapture, onClose }) {
  const { t } = useApp();
  const videoRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let stream;
    let closed = false;
    navigator.mediaDevices
      ?.getUserMedia({ video: { facingMode: { ideal: "environment" } } })
      .then((s) => {
        if (closed) return s.getTracks().forEach((track) => track.stop());
        stream = s;
        videoRef.current.srcObject = s;
      })
      .catch(() => setError("cam_denied"));
    if (!navigator.mediaDevices) setError("cam_unsupported");
    return () => {
      closed = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  const capture = () => {
    const video = videoRef.current;
    const size = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    canvas.getContext("2d").drawImage(
      video,
      (video.videoWidth - size) / 2, (video.videoHeight - size) / 2, size, size,
      0, 0, size, size
    );
    canvas.toBlob((blob) => {
      onCapture(new File([blob], "camera.jpg", { type: "image/jpeg" }));
      onClose();
    }, "image/jpeg", 0.92);
  };

  return (
    <div style={{ marginTop: 12, textAlign: "center" }}>
      {error ? (
        <p>{t(error)}</p>
      ) : (
        <>
          <p style={{ fontSize: "0.82rem" }}>{t("cam_tip", "One leaf, dark background, good light.")}</p>
          <video
            ref={videoRef} autoPlay playsInline muted
            onLoadedMetadata={() => setReady(true)}
            style={{ width: "100%", maxWidth: 360, aspectRatio: "1", objectFit: "cover", borderRadius: 14, background: "#000" }}
          />
        </>
      )}
      <div style={{ display: "flex", gap: 10, justifyContent: "center", marginTop: 8 }}>
        {!error && <button className="btn btn-primary" onClick={capture} disabled={!ready}>{t("cam_capture", "Capture")}</button>}
        <button className="btn btn-outline" onClick={onClose}>{t("cam_cancel", "Cancel")}</button>
      </div>
    </div>
  );
}