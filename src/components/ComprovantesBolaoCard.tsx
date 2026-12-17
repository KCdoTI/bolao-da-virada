import React, { useRef, useState } from "react";
import {
  Camera,
  Eye,
  FileCheck2,
  ImagePlus,
  Loader2,
  Trash2,
  X,
} from "lucide-react";
import type { ComprovanteGeralBolao } from "../types";
import { ReceiptImage } from "./ReceiptImage";

interface ComprovantesBolaoCardProps {
  comprovantes: ComprovanteGeralBolao[];
  canManage?: boolean;
  busy?: boolean;
  onAdd?: (comprovante: ComprovanteGeralBolao) => Promise<boolean>;
  onRemove?: (id: string) => Promise<boolean>;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Não foi possível ler a imagem."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Arquivo de imagem inválido."));
      img.onload = () => {
        const maxSide = 1600;
        let width = img.naturalWidth || img.width;
        let height = img.naturalHeight || img.height;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Navegador não suportou compressão de imagem."));
          return;
        }
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let quality = 0.85;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);
        while (dataUrl.length > 2_400_000 && quality > 0.45) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

export const ComprovantesBolaoCard: React.FC<ComprovantesBolaoCardProps> = ({
  comprovantes,
  canManage = false,
  busy = false,
  onAdd,
  onRemove,
}) => {
  const [titulo, setTitulo] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [preview, setPreview] = useState<ComprovanteGeralBolao | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !onAdd) return;

    setUploading(true);
    setError("");
    try {
      const dataUrl = await compressImageToDataUrl(file);
      const adminToken = window.location.hash.startsWith("#admin-")
        ? window.location.hash.slice(7)
        : "";
      if (!adminToken) {
        throw new Error("Acesso de administrador necessário para enviar comprovante.");
      }

      const res = await fetch("/api/comprovante", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + adminToken,
        },
        body: JSON.stringify({ data: dataUrl, tipo: "geral" }),
        signal: AbortSignal.timeout(25000),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.url) {
        throw new Error(json.error || "Não foi possível enviar a foto do comprovante.");
      }

      const tituloLimpo =
        titulo.trim() ||
        `Comprovante de pagamento #${comprovantes.length + 1}`;
      const ok = await onAdd({
        id: crypto.randomUUID(),
        titulo: tituloLimpo,
        foto_url: json.url,
        criado_em: new Date().toISOString(),
      });
      if (ok) {
        setTitulo("");
      }
    } catch (err: any) {
      setError(err?.message || "Erro ao enviar o comprovante.");
    } finally {
      setUploading(false);
    }
  };

  if (!canManage && comprovantes.length === 0) {
    return null;
  }

  return (
    <section className="card space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <FileCheck2 size={18} className="text-emerald-600 shrink-0" />
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Comprovantes de Pagamento do Grupo ({comprovantes.length})
            </h2>
            <p className="text-xs text-slate-500">
              {canManage
                ? "Suba fotos de recibos da lotérica ou comprovantes gerais do bolão. Eles ficam visíveis automaticamente para todos os participantes com cota paga."
                : "Recibos oficiais de pagamento e registro do bolão enviados pelo organizador."}
            </p>
          </div>
        </div>
      </div>

      {canManage && (
        <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={titulo}
              maxLength={140}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Descrição (ex.: Recibo pagamento lotérica · 16 cotas)"
              className="flex-1 text-sm"
              disabled={uploading || busy}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading || busy}
              className="btn primary text-xs flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
            >
              {uploading ? (
                <>
                  <Loader2 size={15} className="animate-spin" />
                  <span>Enviando foto…</span>
                </>
              ) : (
                <>
                  <ImagePlus size={15} />
                  <span>Subir comprovante</span>
                </>
              )}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 flex items-center gap-1">
            <Camera size={12} className="shrink-0" />
            <span>
              Aceita foto da galeria ou câmera do celular (compressão automática). Pode enviar mesmo depois de encerrar o prazo.
            </span>
          </p>
          {error && (
            <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
              {error}
            </p>
          )}
        </div>
      )}

      {comprovantes.length === 0 ? (
        <p className="text-xs text-slate-500 italic">
          Nenhum comprovante geral enviado ainda. Assim que você pagar na lotérica, basta subir a foto aqui.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {comprovantes.map((comp) => (
            <div
              key={comp.id}
              className="rounded-xl border border-slate-200 bg-white overflow-hidden flex flex-col shadow-2xs"
            >
              <button
                type="button"
                onClick={() => setPreview(comp)}
                className="relative h-40 w-full bg-slate-100 overflow-hidden flex items-center justify-center group cursor-pointer"
                title="Ampliar comprovante"
              >
                <ReceiptImage
                  source={comp.foto_url}
                  alt={comp.titulo}
                  className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                />
                <span className="absolute bottom-2 right-2 px-2 py-1 rounded-lg bg-slate-900/80 text-white text-[11px] font-semibold inline-flex items-center gap-1">
                  <Eye size={12} />
                  Ampliar
                </span>
              </button>
              <div className="p-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 break-words">
                    {comp.titulo}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {new Date(comp.criado_em).toLocaleString("pt-BR")}
                  </p>
                </div>
                {canManage && onRemove && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      if (confirm(`Remover o comprovante "${comp.titulo}"?`)) {
                        void onRemove(comp.id);
                      }
                    }}
                    aria-label={`Remover ${comp.titulo}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                  >
                    <Trash2 size={14} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de visualização em tela cheia */}
      {preview && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Visualizar ${preview.titulo}`}
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreview(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-bold text-sm text-slate-900 truncate">
                  {preview.titulo}
                </h3>
                <p className="text-[11px] text-slate-500">
                  Enviado em {new Date(preview.criado_em).toLocaleString("pt-BR")}
                  {preview.foto_sha256 ? ` · SHA-256: ${preview.foto_sha256.slice(0, 12)}…` : ""}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreview(null)}
                aria-label="Fechar visualização"
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 overflow-auto flex items-center justify-center bg-slate-950/95">
              <ReceiptImage
                source={preview.foto_url}
                alt={preview.titulo}
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
