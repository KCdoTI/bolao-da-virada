import React, { useEffect, useState } from 'react';
import {
  Copy,
  Check,
  MessageCircle,
  ExternalLink,
  ShieldCheck,
  Key,
  QrCode,
  BookmarkCheck,
  X,
  Send,
} from 'lucide-react';
import QRCode from 'qrcode';
import { Bolao, Participante, Jogo } from '../types';
import {
  buildWhatsAppAdminBackupMessage,
  buildWhatsAppShareMessage,
  type TomMensagem,
} from '../utils/transparency';

interface ShareBarProps {
  bolao: Bolao;
  participantes: Participante[];
  jogos: Jogo[];
  onOpenPublicView: () => void;
  onOpenAvisarJogosProntos?: () => void;
}

const TONS_COMPARTILHAMENTO: { id: TomMensagem; label: string }[] = [
  { id: 'equilibrado', label: 'Equilibrado' },
  { id: 'descontraido', label: 'Descontraído' },
  { id: 'direto', label: 'Direto' },
  { id: 'urgente', label: 'Reta final' },
];

export const ShareBar: React.FC<ShareBarProps> = ({
  bolao,
  participantes,
  jogos,
  onOpenPublicView,
  onOpenAvisarJogosProntos,
}) => {
  const [copiedPublic, setCopiedPublic] = useState(false);
  const [copiedAdmin, setCopiedAdmin] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [tom, setTom] = useState<TomMensagem>('equilibrado');
  const [showAdminQr, setShowAdminQr] = useState(false);
  const [adminQrSvg, setAdminQrSvg] = useState('');

  const baseUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://bolao-da-virada.app';
  const publicUrl = `${baseUrl}/#b-${bolao.hash_slug}`;
  const adminUrl = `${baseUrl}/#admin-${bolao.admin_token || bolao.id}`;

  useEffect(() => {
    let active = true;
    if (!showAdminQr) return;
    QRCode.toString(adminUrl, {
      type: 'svg',
      width: 196,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then((svg) => {
        if (active) setAdminQrSvg(svg);
      })
      .catch(() => {
        if (active) setAdminQrSvg('');
      });
    return () => {
      active = false;
    };
  }, [showAdminQr, adminUrl]);

  const handleCopyPublicLink = async () => {
    try {
      await navigator.clipboard.writeText(publicUrl);
      setCopiedPublic(true);
      setTimeout(() => setCopiedPublic(false), 2200);
    } catch {
      setCopyError('Não foi possível copiar. Selecione o link público exibido abaixo.');
    }
  };

  const handleCopyAdminLink = async () => {
    try {
      await navigator.clipboard.writeText(adminUrl);
      setCopiedAdmin(true);
      setTimeout(() => setCopiedAdmin(false), 2200);
    } catch {
      setCopyError(
        'Não foi possível copiar. Guarde o endereço desta página para administrar o bolão.',
      );
    }
  };

  const handleWhatsAppShare = () => {
    const rawMsg = buildWhatsAppShareMessage(bolao, participantes, jogos, publicUrl, tom);
    const encoded = encodeURIComponent(rawMsg);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  const handleSaveAdminWhatsApp = () => {
    const rawMsg = buildWhatsAppAdminBackupMessage(bolao, adminUrl);
    const encoded = encodeURIComponent(rawMsg);
    window.open(`https://api.whatsapp.com/send?text=${encoded}`, '_blank');
  };

  return (
    <div className="bg-slate-900 dark:bg-slate-900/90 text-white p-4 sm:p-5 rounded-2xl shadow-xs border border-slate-800 mb-6 space-y-4">
      {copyError && (
        <p role="alert" className="text-xs text-rose-300 bg-rose-950/60 border border-rose-800 px-3 py-2 rounded-xl">
          {copyError}
        </p>
      )}
      <div className="flex flex-col lg:flex-row lg:flex-wrap lg:items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <ShieldCheck size={18} className="text-emerald-400" />
            <h2 className="font-bold text-sm sm:text-base text-white">
              Links de Compartilhamento e Cofre Admin
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-1 max-w-xl">
            O <strong>Link Público</strong> é seguro para o grupo no WhatsApp (oculta pendências individuais e telefones). O <strong>Link Admin</strong> é exclusivo para você abrir em outro PC ou no celular.
          </p>

          <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs font-mono">
            <div className="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800 text-emerald-300 max-w-full sm:max-w-md min-w-0 truncate">
              <span className="text-slate-500 select-none">Público:</span>
              <span className="truncate">{publicUrl}</span>
            </div>

            <button
              type="button"
              onClick={handleCopyAdminLink}
              title="Copiar link com token de administrador para abrir em outro dispositivo"
              className="text-[11px] font-sans font-semibold bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white px-2.5 py-1 rounded-lg border border-slate-700 flex items-center gap-1 transition cursor-pointer"
            >
              <Key size={12} className="text-amber-400" />
              <span>{copiedAdmin ? 'Link Admin Copiado!' : 'Copiar Link Admin'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAdminQr((v) => !v)}
              title="Exibir QR Code para abrir o painel de administrador no seu celular"
              className={`text-[11px] font-sans font-semibold px-2.5 py-1 rounded-lg border flex items-center gap-1 transition cursor-pointer ${
                showAdminQr
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white border-slate-700'
              }`}
            >
              <QrCode size={12} className="text-amber-400" />
              <span>Abrir no Celular (QR)</span>
            </button>

            <button
              type="button"
              onClick={handleSaveAdminWhatsApp}
              title="Enviar o link Admin para o seu próprio WhatsApp como backup"
              className="text-[11px] font-sans font-semibold bg-slate-800 hover:bg-slate-700 text-emerald-300 hover:text-emerald-200 px-2.5 py-1 rounded-lg border border-slate-700 flex items-center gap-1 transition cursor-pointer"
            >
              <BookmarkCheck size={12} />
              <span>Salvar no meu WhatsApp</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:items-end gap-2 shrink-0">
          {/* Seletor rápido de tom para o WhatsApp */}
          <div className="flex flex-wrap items-center gap-1 text-[11px]">
            <span className="text-slate-400 mr-1">Tom do convite:</span>
            {TONS_COMPARTILHAMENTO.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTom(t.id)}
                className={`px-2 py-0.5 rounded-md font-semibold transition cursor-pointer ${
                  tom === t.id
                    ? 'bg-emerald-500/25 text-emerald-300 border border-emerald-500/50'
                    : 'bg-slate-800/70 text-slate-400 hover:text-white border border-slate-700/60'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Botão Copiar Link Público */}
            <button
              type="button"
              onClick={handleCopyPublicLink}
              aria-label="Copiar link público do grupo"
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-slate-800 hover:bg-slate-700/80 active:scale-[0.98] text-white text-xs font-semibold py-2 px-3.5 rounded-xl border border-slate-700/60 transition-all duration-150 shadow-xs cursor-pointer"
            >
              {copiedPublic ? <Check size={15} className="text-emerald-400" /> : <Copy size={15} />}
              <span>{copiedPublic ? 'Link Copiado!' : 'Copiar Link Público'}</span>
            </button>

            {/* Botão Avisar no PV: Jogos e Comprovantes Prontos */}
            {onOpenAvisarJogosProntos && (
              <button
                type="button"
                onClick={onOpenAvisarJogosProntos}
                aria-label="Avisar participantes pagos no PV que jogos e comprovantes estão prontos"
                className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-amber-400 hover:bg-amber-300 active:scale-[0.98] text-slate-950 text-xs font-bold py-2 px-3.5 rounded-xl shadow-xs transition-all duration-150 cursor-pointer"
              >
                <Send size={14} />
                <span>Avisar no PV: Jogos Prontos</span>
              </button>
            )}

            {/* Botão WhatsApp Formatado */}
            <button
              type="button"
              onClick={handleWhatsAppShare}
              aria-label="Enviar resumo do bolão no WhatsApp"
              className="flex-1 sm:flex-initial flex items-center justify-center gap-2 bg-emerald-500 hover:bg-emerald-400 active:scale-[0.98] text-slate-950 text-xs font-bold py-2 px-4 rounded-xl shadow-xs transition-all duration-150 cursor-pointer"
            >
              <MessageCircle size={15} className="fill-slate-950 text-slate-950" />
              <span>Compartilhar no WhatsApp</span>
            </button>

            {/* Alternar para Visão do Participante */}
            <button
              type="button"
              onClick={onOpenPublicView}
              aria-label="Visualizar tela pública do participante"
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white transition-all duration-150 active:scale-[0.98] border border-slate-700/50 text-xs font-medium cursor-pointer"
              title="Abrir como participante"
            >
              <ExternalLink size={14} />
              <span className="hidden sm:inline">Ver como Cotista</span>
            </button>
          </div>
        </div>
      </div>

      {/* Painel expansível: QR Code do Link Admin para abrir no celular */}
      {showAdminQr && (
        <div className="p-4 rounded-xl bg-slate-950/90 border border-amber-500/40 flex flex-col sm:flex-row items-center gap-4">
          {adminQrSvg && (
            <div
              className="bg-white p-2 rounded-xl shrink-0"
              dangerouslySetInnerHTML={{ __html: adminQrSvg }}
            />
          )}
          <div className="space-y-2 text-xs flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <strong className="text-amber-300 text-sm">
                Abrir Painel Admin no Celular (uso exclusivo seu)
              </strong>
              <button
                type="button"
                onClick={() => setShowAdminQr(false)}
                aria-label="Fechar QR Code Admin"
                className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <p className="text-slate-300 leading-relaxed">
              Aponte a câmera do seu celular para abrir este bolão já logado como administrador — ideal para tirar foto dos bilhetes na lotérica ou confirmar PIX pelo celular.
            </p>
            <p className="text-[11px] text-amber-200/80">
              ⚠️ Não compartilhe este QR Code no grupo. Ele dá acesso total de edição ao bolão.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
