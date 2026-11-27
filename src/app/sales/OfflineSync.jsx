"use client";

// Shows orders waiting on this phone and sends them when possible:
// when the page opens, when the browser says the network is back, and every
// 30 seconds (the "online" event is not reliable on every phone).
// Also registers the service worker that lets the order page open offline.
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { flushQueue, loadQueue, QUEUE_EVENT } from "@/lib/orderQueue";

function subscribe(callback) {
  window.addEventListener(QUEUE_EVENT, callback);
  window.addEventListener("storage", callback);
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener(QUEUE_EVENT, callback);
    window.removeEventListener("storage", callback);
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export default function OfflineSync({ userId }) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [lastSent, setLastSent] = useState(0);

  // Re-read the queue whenever it changes (string so React can compare it).
  const queueJson = useSyncExternalStore(
    subscribe,
    () => JSON.stringify(loadQueue(localStorage, userId)),
    () => "[]"
  );
  const online = useSyncExternalStore(subscribe, () => navigator.onLine, () => true);
  const queue = JSON.parse(queueJson);

  const sync = useCallback(async () => {
    if (!loadQueue(localStorage, userId).length) return;
    setSyncing(true);
    try {
      const { sent } = await flushQueue(localStorage, userId, fetch);
      if (sent.length) {
        setLastSent(sent.length);
        router.refresh(); // show the new orders in "My orders"
      }
    } finally {
      setSyncing(false);
    }
  }, [userId, router]);

  useEffect(() => {
    const first = setTimeout(sync, 0); // as soon as the page has opened
    const timer = setInterval(sync, 30000);
    window.addEventListener("online", sync);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("online", sync);
    };
  }, [sync]);

  // Service worker only in production builds (in development it would cache
  // code that is still changing).
  useEffect(() => {
    if (process.env.NODE_ENV === "production" && "serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {});
    }
  }, []);

  if (!queue.length && online && !lastSent) return null;

  return (
    <div className="mb-3 space-y-2">
      {!online && (
        <p className="rounded-md bg-slate-800 px-3 py-2 text-sm text-white">
          You are offline. You can still take orders; they will be sent when the network returns.
        </p>
      )}
      {queue.length > 0 && (
        <div className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <div className="flex items-center justify-between gap-2">
            <span>
              {queue.length} order{queue.length > 1 ? "s" : ""} saved on this phone, waiting to be sent.
            </span>
            <button
              type="button"
              onClick={sync}
              disabled={syncing}
              className="rounded border border-amber-400 px-2 py-1 text-xs font-medium disabled:opacity-60"
            >
              {syncing ? "Sending…" : "Send now"}
            </button>
          </div>
          {queue.filter((o) => o.error).map((o) => (
            <p key={o.clientRef} className="mt-1 text-xs text-red-700">
              {o.customerName}: refused, {o.error}. Please take this order again.
            </p>
          ))}
        </div>
      )}
      {lastSent > 0 && !queue.length && (
        <p className="rounded-md bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          {lastSent} saved order{lastSent > 1 ? "s were" : " was"} sent to the factory.
        </p>
      )}
    </div>
  );
}
