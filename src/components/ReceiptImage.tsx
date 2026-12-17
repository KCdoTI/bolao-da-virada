import React, { useEffect, useState } from "react";

export function ReceiptImage({
  source,
  alt,
  className,
}: {
  source: string;
  alt: string;
  className?: string;
}) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    if (!source.startsWith("receipt:")) {
      setUrl(source.startsWith("data:image/") ? source : "");
      return;
    }
    setUrl("");
    setError("");

    const hash = typeof window !== "undefined" ? window.location.hash : "";
    let endpoint = "/api/comprovante?id=" + encodeURIComponent(source.slice(8));
    const headers: Record<string, string> = {};

    if (hash.startsWith("#admin-")) {
      headers.Authorization = "Bearer " + hash.slice(7);
    } else if (hash.startsWith("#cota-")) {
      const rest = hash.slice(6);
      const dot = rest.indexOf(".");
      if (dot > 0) {
        const slug = rest.slice(0, dot);
        const cota = rest.slice(dot + 1);
        endpoint +=
          "&slug=" + encodeURIComponent(slug) + "&cota=" + encodeURIComponent(cota);
      }
    }

    fetch(endpoint, {
      headers,
      signal: AbortSignal.timeout(15000),
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) throw new Error(data.error);
        if (active) setUrl(data.data);
      })
      .catch(() => {
        if (active)
          setError(
            "Não foi possível carregar a foto. Reabra o comprovante para tentar novamente.",
          );
      });
    return () => {
      active = false;
    };
  }, [source]);
  return error ? (
    <p role="alert" className="text-xs text-rose-600">
      {error}
    </p>
  ) : url ? (
    <img src={url} alt={alt} className={className} />
  ) : (
    <p role="status" className="text-xs text-slate-500">
      Carregando comprovante…
    </p>
  );
}
