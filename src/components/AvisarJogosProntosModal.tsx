import React, { useEffect, useState } from 'react';
import {
  X,
  Send,
  Check,
  Copy,
  CheckCircle2,
  Server,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import type { Bolao, Jogo, Participante } from '../types';
import { obterCotasPagas } from '../utils/lotteryEngine';
import {
  buildParticipantPortalUrl,
  buildWhatsAppDirectUrl,
  buildWhatsAppGamesReadyIndividualMessage,
  type TomMensagem,
} from '../utils/transparency';
import { useModalFocus } from '../hooks/useModalFocus';

interface AvisarJogosProntosModalProps {
  isOpen: boolean;
  onClose: () => void;
  bolao: Bolao;
  participantes: Participante[];
  jogos: Jogo[];
}

export const AvisarJogosProntosModal: React.FC<AvisarJogosProntosModalProps> = ({
  isOpen,
  onClose,
  bolao,
  participantes,
  jogos,
}) => {
  const [activeTab, setActiveTab] = useState<'pv' | 'automacao'>('pv');
  const [tom, setTom] = useState<TomMensagem>('descontraido');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [enviados, setEnviados] = useState<Record<string, boolean>>({});
  const [webhookUrl, setWebhookUrl] = useState(
    'http://192.168.1.15:5678/webhook/bolao-jogos-prontos',
  );
  const [webhookStatus, setWebhookStatus] = useState<
    'idle' | 'sending' | 'success' | 'error'
  >('idle');
  const [webhookMessage, setWebhookMessage] = useState('');
  useModalFocus(isOpen, onClose);

  const storageKey = `bolao_pv_jogos_enviados_${bolao.id}`;

  useEffect(() => {
    if (!isOpen) return;
    try {
      const saved = localStorage.getItem(storageKey);
      setEnviados(saved ? JSON.parse(saved) : {});
    } catch {
      setEnviados({});
    }
  }, [isOpen, storageKey]);

  if (!isOpen) return null;

  const pagos = participantes.filter((p) => obterCotasPagas(p) > 0);
  const pendentesCount = participantes.length - pagos.length;
  const enviadosCount = pagos.filter((p) => enviados[p.id]).length;

  const baseUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://bolao-da-virada.app';

  const markSent = (id: string, value = true) => {
    setEnviados((prev) => {
      const next = { ...prev, [id]: value };
      try {
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        // ignora indisponibilidade de storage
      }
      return next;
    });
  };

  const resetSent = () => {
    setEnviados({});
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignora
    }
  };

  const sampleParticipant = pagos[0];
  const samplePreview = sampleParticipant
    ? buildWhatsAppGamesReadyIndividualMessage(
        sampleParticipant,
        bolao,
        jogos,
        buildParticipantPortalUrl(baseUrl, bolao, sampleParticipant),
        tom,
      )
    : '';

  const handleCopyOne = async (p: Participante, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(p.id);
      markSent(p.id, true);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // fallback silencioso
    }
  };

  const handleSendWebhook = async () => {
    setWebhookStatus('sending');
    setWebhookMessage('');
    try {
      const payload = {
        evento: 'jogos_comprovantes_liberados',
        timestamp: new Date().toISOString(),
        bolao: {
          id: bolao.id,
          nome: bolao.nome,
          modalidade: bolao.modalidade,
          concurso_numero: bolao.concurso_numero,
          data_sorteio: bolao.data_sorteio,
        },
        resumo: {
          total_pagos: pagos.length,
          total_jogos: jogos.length,
          comprovantes_gerais: bolao.comprovantes_gerais?.length || 0,
        },
        destinatarios: pagos.map((p) => {
          const personalUrl = buildParticipantPortalUrl(baseUrl, bolao, p);
          return {
            id: p.id,
            nome: p.nome,
            telefone: p.telefone,
            cotas_pagas: obterCotasPagas(p),
            link_exclusivo: personalUrl,
            mensagem: buildWhatsAppGamesReadyIndividualMessage(
              p,
              bolao,
              jogos,
              personalUrl,
              tom,
            ),
          };
        }),
      };

      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        setWebhookStatus('success');
        setWebhookMessage(
          `Disparo enviado para o n8n com ${pagos.length} destinatário(s) pago(s).`,
        );
      } else {
        setWebhookStatus('error');
        setWebhookMessage(
          `Nó respondeu com status ${res.status}. Verifique o workflow no n8n.`,
        );
      }
    } catch (err: any) {
      setWebhookStatus('error');
      setWebhookMessage(
        `Falha ao conectar no nó (${err?.message || 'offline'}). Verifique se o Raspberry Pi / n8n está acessível.`,
      );
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-jogos-prontos-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl w-full max-w-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-500/25 shrink-0">
              <Sparkles size={20} />
            </div>
            <div className="min-w-0">
              <h2
                id="modal-jogos-prontos-title"
                className="text-base font-bold text-slate-900 dark:text-slate-100 truncate"
              >
                Avisar no PV: Jogos e Comprovantes Prontos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {pagos.length} cotista(s) pago(s) · {enviadosCount} já avisado(s)
                {pendentesCount > 0 ? ` · ${pendentesCount} pendente(s) fora desta lista` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="w-9 h-9 rounded-xl flex items-center justify-center text-slate-400 hover:text-slate-600 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Seletor de Tom */}
        <div className="px-5 pt-3 flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-slate-500 mr-1">Tom da mensagem:</span>
            {(
              [
                { id: 'descontraido', label: 'Descontraído' },
                { id: 'equilibrado', label: 'Equilibrado' },
                { id: 'direto', label: 'Direto' },
              ] as { id: TomMensagem; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTom(item.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold transition cursor-pointer ${
                  tom === item.id
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {enviadosCount > 0 && (
            <button
              type="button"
              onClick={resetSent}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-800 font-semibold cursor-pointer"
            >
              <RotateCcw size={12} />
              <span>Limpar marcações</span>
            </button>
          )}
        </div>

        {/* Abas */}
        <div className="px-5 pt-3 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('pv')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition cursor-pointer ${
              activeTab === 'pv'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Enviar no PV ({pagos.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('automacao')}
            className={`pb-2.5 px-3 text-xs font-semibold border-b-2 transition cursor-pointer ${
              activeTab === 'automacao'
                ? 'border-emerald-500 text-emerald-600 dark:text-emerald-400'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Disparo em Lote (Raspberry / n8n)
          </button>
        </div>

        {/* Conteúdo */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {pagos.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Ainda não há participantes com pagamento confirmado para receber o link dos jogos e comprovantes.
            </div>
          ) : activeTab === 'pv' ? (
            <div className="space-y-4">
              {/* Prévia da mensagem */}
              <details className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-3">
                <summary className="text-xs font-bold text-slate-700 dark:text-slate-300 cursor-pointer">
                  Ver prévia da mensagem (exemplo: {sampleParticipant?.nome})
                </summary>
                <pre className="mt-2.5 text-[11px] font-mono text-slate-700 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                  {samplePreview}
                </pre>
              </details>

              {/* Lista 1-clique */}
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {pagos.map((p) => {
                  const personalUrl = buildParticipantPortalUrl(baseUrl, bolao, p);
                  const msg = buildWhatsAppGamesReadyIndividualMessage(
                    p,
                    bolao,
                    jogos,
                    personalUrl,
                    tom,
                  );
                  const hasPhone = p.telefone.replace(/\D/g, '').length >= 8;
                  const directUrl = hasPhone
                    ? buildWhatsAppDirectUrl(p.telefone, msg)
                    : `https://api.whatsapp.com/send?text=${encodeURIComponent(msg)}`;
                  const jaEnviado = Boolean(enviados[p.id]);

                  return (
                    <div
                      key={p.id}
                      className={`py-3 flex flex-wrap items-center justify-between gap-2 ${
                        jaEnviado ? 'opacity-75' : ''
                      }`}
                    >
                      <div className="min-w-0 flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => markSent(p.id, !jaEnviado)}
                          title={jaEnviado ? 'Desmarcar como avisado' : 'Marcar como avisado'}
                          className={`w-6 h-6 rounded-full flex items-center justify-center border shrink-0 cursor-pointer transition ${
                            jaEnviado
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'bg-white border-slate-300 text-transparent hover:border-emerald-500'
                          }`}
                        >
                          <Check size={13} />
                        </button>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-bold text-xs text-slate-900 dark:text-slate-100 truncate">
                              {p.nome}
                            </span>
                            {jaEnviado && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 inline-flex items-center gap-0.5">
                                <CheckCircle2 size={10} />
                                Avisado
                              </span>
                            )}
                          </div>
                          <span className="text-[11px] text-slate-500 block">
                            {obterCotasPagas(p)}{' '}
                            {obterCotasPagas(p) === 1 ? 'cota paga' : 'cotas pagas'}
                            {p.telefone ? ` · ${p.telefone}` : ' · sem telefone'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopyOne(p, msg)}
                          className="px-2.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          title="Copiar mensagem pronta com o link individual"
                        >
                          {copiedId === p.id ? (
                            <>
                              <Check size={13} className="text-emerald-600" />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy size={13} />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>

                        <a
                          href={directUrl}
                          target="_blank"
                          rel="noreferrer"
                          onClick={() => markSent(p.id, true)}
                          className={`px-3 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition ${
                            jaEnviado
                              ? 'bg-slate-200 hover:bg-slate-300 text-slate-700'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
                          }`}
                        >
                          <Send size={13} />
                          <span>{jaEnviado ? 'Reenviar PV' : 'Enviar no PV'}</span>
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Envia um único POST JSON para o seu <strong>Raspberry Pi / n8n</strong> com a lista de todos os <strong>{pagos.length} participante(s) pago(s)</strong>, cada um já com telefone, link exclusivo <code>#cota-...</code> e mensagem personalizada pronta para disparo automático no PV.
              </p>
              <label className="block space-y-1">
                <span className="font-bold text-slate-700 dark:text-slate-300">
                  URL do Webhook (n8n):
                </span>
                <input
                  type="url"
                  value={webhookUrl}
                  onChange={(e) => setWebhookUrl(e.target.value)}
                  className="w-full font-mono text-xs"
                />
              </label>

              {webhookMessage && (
                <p
                  role="status"
                  className={`p-3 rounded-xl border text-xs font-semibold ${
                    webhookStatus === 'success'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-rose-50 border-rose-200 text-rose-800'
                  }`}
                >
                  {webhookMessage}
                </p>
              )}

              <button
                type="button"
                disabled={webhookStatus === 'sending'}
                onClick={() => void handleSendWebhook()}
                className="w-full py-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Server size={15} />
                <span>
                  {webhookStatus === 'sending'
                    ? 'Disparando para o n8n…'
                    : `Disparar para todos os ${pagos.length} pagos via n8n`}
                </span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
