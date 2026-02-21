"use client";

import { useEffect, useState } from "react";

interface ToastMessage {
  id: number;
  text: string;
  type: "success" | "info" | "error";
}

let toastId = 0;
let addToastFn: ((text: string, type?: ToastMessage["type"]) => void) | null =
  null;

export function showToast(text: string, type: ToastMessage["type"] = "success") {
  addToastFn?.(text, type);
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    addToastFn = (text, type = "success") => {
      const id = ++toastId;
      setToasts((prev) => [...prev, { id, text, type }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3000);
    };
    return () => {
      addToastFn = null;
    };
  }, []);

  const bgColors = {
    success: "bg-green-600",
    info: "bg-blue-600",
    error: "bg-red-600",
  };

  return (
    <div className="fixed top-4 right-4 z-50 flex flex-col gap-2">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`${bgColors[toast.type]} text-white px-4 py-3 rounded-lg shadow-lg animate-slide-in font-sans text-sm max-w-sm`}
        >
          {toast.text}
        </div>
      ))}
    </div>
  );
}
