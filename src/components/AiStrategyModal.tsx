import React, { useEffect, useMemo, useState } from 'react';
import {
  Sparkles,
  X,
  Check,
  Brain,
  BarChart3,
  Flame,
  Scale,
  Grid,
  ShieldAlert,
  RefreshCw,
  Users,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import { Jogo, PalpiteParticipante } from '../types';
import { getModalidadeInfo } from '../constants/lotteryCatalog';
import {
  analisarCoberturaBolao,
  gerarJogoEstrategico,
  EstrategiaTipo,
  JogoEstrategicoGerado,
} from '../utils/aiStrategyEngine';

interface AiStrategyModalProps {
  isOpen: boolean;
  onClose: () => void;
  jogos: Jogo[];
  modalidade?: string;
  palpites?: PalpiteParticipante[];
  onApplyToVolante: (dezenas: number[]) => void;
}

export const AiStrategyModal: React.FC<AiStrategyModalProps> = ({
  isOpen,
  onClose,
  jogos,
  modalidade = 'Mega-Sena',
  palpites = [],
  onApplyToVolante,
}) => {
  const info = getModalidadeInfo(modalidade);
  const [activeTab, setActiveTab] = useState<'gerador' | 'cobertura'>('gerador');
  const [estrategia, setEstrategia] = useState<EstrategiaTipo>(
    palpites.length > 0 ? 'palpites' : 'equilibrio',
  );
  const [qtdDezenas, setQtdDezenas] = useState<number>(info.minimoDezenas);

  const opcoesDezenas = useMemo(() => {
    const lista: number[] = [];
    for (let n = info.minimoDezenas; n <= Math.min(info.maximoDezenas, info.minimoDezenas + 9); n++) {
      lista.push(n);
    }
    if (info.maximoDezenas > lista[lista.length - 1]) {
      lista.push(info.maximoDezenas);
    }
    return lista;
  }, [info.minimoDezenas, info.maximoDezenas]);

  const dezenasExistentes = useMemo(
    () => Array.from(new Set(jogos.flatMap((j) => j.dezenas))).sort((a, b) => a - b),
    [jogos],
  );

  const [jogoGerado, setJogoGerado] = useState<JogoEstrategicoGerado>(() =>
    gerarJogoEstrategico(
      palpites.length > 0 ? 'palpites' : 'equilibrio',
      info.minimoDezenas,
      dezenasExistentes,
      { modalidade, palpites },
    ),
  );

  useEffect(() => {
    setQtdDezenas(info.minimoDezenas);
    setJogoGerado(
      gerarJogoEstrategico(estrategia, info.minimoDezenas, dezenasExistentes, {
        modalidade,
        palpites,
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalidade, isOpen]);

  const analise = useMemo(
    () => analisarCoberturaBolao(jogos, modalidade, palpites),
    [jogos, modalidade, palpites],
  );

  if (!isOpen) return null;

  const handleGerarNovo = (tipo: EstrategiaTipo = estrategia, qtd: number = qtdDezenas) => {
    const novo = gerarJogoEstrategico(tipo, qtd, dezenasExistentes, {
      modalidade,
      palpites,
    });
    setJogoGerado(novo);
  };

  const handleSelectEstrategia = (tipo: EstrategiaTipo) => {
    setEstrategia(tipo);
    handleGerarNovo(tipo, qtdDezenas);
  };

  const handleSelectQtd = (qtd: number) => {
    setQtdDezenas(qtd);
    handleGerarNovo(estrategia, qtd);
  };

  const handleAplicar = () => {
    onApplyToVolante(jogoGerado.dezenas);
    onClose();
  };

  const antidivisaoBadgeClass =
    analise.antidivisao.nivel === 'Excelente'
      ? 'bg-emerald-100 text-emerald-800 border-emerald-300'
      : analise.antidivisao.nivel === 'Bom'
        ? 'bg-teal-100 text-teal-800 border-teal-300'
        : analise.antidivisao.nivel === 'Moderado'
          ? 'bg-amber-100 text-amber-800 border-amber-300'
          : 'bg-rose-100 text-rose-800 border-rose-300';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Consultor Estatístico e IA do Bolão"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-in fade-in duration-150"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 w-full max-w-2xl rounded-2xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-slate-800 border border-amber-500/30 text-amber-400 flex items-center justify-center shadow-xs">
              <Sparkles size={16} />
            </div>
            <div>
              <h3 className="font-bold text-base leading-tight">
                Consultor Estatístico & Palpites · {info.nome}
              </h3>
              <p className="text-xs text-slate-400">
                Cobertura real, probabilidade combinada, índice antidivisão e voz da galera
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar consultor IA"
            className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        {/* Abas do Modal */}
        <div className="p-3 bg-slate-50 dark:bg-slate-800/50 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('gerador')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'gerador'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <Brain size={14} />
            <span>Gerador Inteligente</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('cobertura')}
            className={`flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-lg transition cursor-pointer ${
              activeTab === 'cobertura'
                ? 'bg-white dark:bg-slate-900 text-emerald-700 dark:text-emerald-400 shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            <BarChart3 size={14} />
            <span>
              Raio-X do Bolão ({analise.percentualCobertura}% · {analise.probabilidade.multiplicadorChance}x)
            </span>
          </button>
        </div>

        {/* Conteúdo Aba: GERADOR */}
        {activeTab === 'gerador' && (
          <div className="p-5 overflow-y-auto space-y-4">
            {/* Escolha da Estratégia */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-2">
                1. Selecione a Estratégia:
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectEstrategia('palpites')}
                  className={`p-3 rounded-xl border text-left transition flex items-start gap-2.5 sm:col-span-2 cursor-pointer ${
                    estrategia === 'palpites'
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <Users size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200">
                        Voz da Galera (Palpites dos Participantes)
                      </h4>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                        {analise.totalPalpitesAnalisados} palpite(s)
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Prioriza as dezenas mais votadas pela turma no portal e completa o volante sem repetições.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectEstrategia('equilibrio')}
                  className={`p-3 rounded-xl border text-left transition flex items-start gap-2.5 cursor-pointer ${
                    estrategia === 'equilibrio'
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <Scale size={18} className="text-emerald-600 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200">Equilíbrio Matemático</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Paridade balanceada entre pares e ímpares pela cartela inteira.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectEstrategia('espalhada')}
                  className={`p-3 rounded-xl border text-left transition flex items-start gap-2.5 cursor-pointer ${
                    estrategia === 'espalhada'
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <Grid size={18} className="text-blue-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200">
                      Dispersão Antidivisão
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Espalha pelos 4 blocos da cartela, evitando excesso de datas (01–31).
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectEstrategia('fechamento')}
                  className={`p-3 rounded-xl border text-left transition flex items-start gap-2.5 cursor-pointer ${
                    estrategia === 'fechamento'
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <ShieldAlert size={18} className="text-purple-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200">Preencher Inexploradas</h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      Foca em dezenas que o bolão ainda não apostou em nenhum volante.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSelectEstrategia('historica')}
                  className={`p-3 rounded-xl border text-left transition flex items-start gap-2.5 cursor-pointer ${
                    estrategia === 'historica'
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 ring-2 ring-emerald-500'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <Flame size={18} className="text-amber-500 shrink-0 mt-0.5" />
                  <div>
                    <h4 className="font-bold text-xs text-slate-800 dark:text-slate-200">
                      {info.modalidadeBase === 'Mega-Sena' ? 'Campeões da Virada' : 'Clássica Equilibrada'}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {info.modalidadeBase === 'Mega-Sena'
                        ? 'Mistura dezenas tradicionais da Virada com números acima de 31.'
                        : 'Combinação equilibrada para a cartela da modalidade.'}
                    </p>
                  </div>
                </button>
              </div>
            </div>

            {/* Quantidade de Dezenas */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider">
                2. Dezenas no Volante ({info.minimoDezenas} a {info.maximoDezenas}):
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {opcoesDezenas.map((qtd) => (
                  <button
                    key={qtd}
                    type="button"
                    onClick={() => handleSelectQtd(qtd)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-extrabold transition cursor-pointer ${
                      qtdDezenas === qtd
                        ? 'bg-emerald-600 text-white shadow-xs'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200'
                    }`}
                  >
                    {qtd}
                  </button>
                ))}
              </div>
            </div>

            {/* Display do Jogo Gerado */}
            <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/30 dark:to-teal-950/20 border border-emerald-200 dark:border-emerald-800/60 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
                    {jogoGerado.titulo}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 ml-2">
                    ({jogoGerado.dezenas.length} dezenas · {jogoGerado.estatisticas.apostasSimplesEquivalentes.toLocaleString('pt-BR')}x simples)
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handleGerarNovo()}
                  className="p-1.5 rounded-lg text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900 transition flex items-center gap-1 text-xs font-semibold cursor-pointer"
                  title="Gerar outra combinação com mesma estratégia"
                >
                  <RefreshCw size={13} />
                  <span>Sortear outro</span>
                </button>
              </div>

              {/* Bolinhas */}
              <div className="flex flex-wrap gap-2">
                {jogoGerado.dezenas.map((num) => (
                  <span
                    key={num}
                    className="w-10 h-10 rounded-full bg-emerald-600 text-white font-extrabold text-sm flex items-center justify-center shadow-md ring-2 ring-emerald-400"
                  >
                    {num < 10 ? `0${num}` : num}
                  </span>
                ))}
              </div>

              {/* Métricas do Jogo Gerado */}
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400 pt-1 border-t border-emerald-200/60 dark:border-emerald-800/40">
                <span>
                  Paridade:{' '}
                  <strong className="text-emerald-700 dark:text-emerald-400 font-bold">
                    {jogoGerado.estatisticas.pares} pares / {jogoGerado.estatisticas.impares} ímpares
                  </strong>
                </span>
                <span>
                  Quadrantes:{' '}
                  <strong className="text-slate-700 dark:text-slate-300 font-mono">
                    Q1:{jogoGerado.estatisticas.quadrantes.q1} Q2:{jogoGerado.estatisticas.quadrantes.q2} Q3:{jogoGerado.estatisticas.quadrantes.q3} Q4:{jogoGerado.estatisticas.quadrantes.q4}
                  </strong>
                </span>
                {info.universoNumeros > 31 && (
                  <span>
                    Acima de 31:{' '}
                    <strong className="text-slate-700 dark:text-slate-300">
                      {jogoGerado.estatisticas.acimaDe31}
                    </strong>
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed italic">
                "{jogoGerado.explicacao}"
              </p>
            </div>
          </div>
        )}

        {/* Conteúdo Aba: RAIO-X / COBERTURA DO BOLÃO */}
        {activeTab === 'cobertura' && (
          <div className="p-5 overflow-y-auto space-y-4">
            {/* 3 KPIs Principais */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 uppercase font-bold">
                  Cobertura da Cartela
                </span>
                <div className="text-2xl font-black text-emerald-600 dark:text-emerald-400 font-mono mt-1">
                  {analise.percentualCobertura}%
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {analise.dezenasUnicasCobertas.length} de {analise.universoNumeros} dezenas em {analise.totalJogos} jogo(s)
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 uppercase font-bold flex items-center gap-1">
                  <TrendingUp size={12} className="text-emerald-600" />
                  Multiplicador Real
                </span>
                <div className="text-2xl font-black text-slate-900 dark:text-white font-mono mt-1">
                  {analise.probabilidade.multiplicadorChance.toLocaleString('pt-BR')}x
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {analise.probabilidade.apostasSimplesEquivalentes > 0
                    ? `1 em ${analise.probabilidade.chancePrincipalUmEm.toLocaleString('pt-BR')} na faixa principal`
                    : 'Sem jogos cadastrados'}
                </p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] text-slate-500 uppercase font-bold flex items-center gap-1">
                  <ShieldCheck size={12} className="text-teal-600" />
                  Índice Antidivisão
                </span>
                <div className="flex items-baseline gap-2 mt-1">
                  <span className="text-2xl font-black text-slate-900 dark:text-white font-mono">
                    {analise.antidivisao.indice}
                  </span>
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${antidivisaoBadgeClass}`}>
                    {analise.antidivisao.nivel}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {analise.universoNumeros > 31
                    ? `${analise.antidivisao.percentualDatas}% entre 01–31`
                    : 'Distribuição geral da cartela'}
                </p>
              </div>
            </div>

            {/* Diagnóstico */}
            <div className="p-4 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-800/60 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                <Brain size={15} />
                <span>Parecer Estatístico do Bolão:</span>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                {analise.diagnosticoIa}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {analise.antidivisao.explicacao}
              </p>

              {analise.pontosFortes.length > 0 && (
                <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/40 space-y-1">
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 block">
                    Pontos Fortes:
                  </span>
                  {analise.pontosFortes.map((p, i) => (
                    <div key={i} className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                      <Check size={13} className="text-emerald-600 mt-0.5 shrink-0" />
                      <span>{p}</span>
                    </div>
                  ))}
                </div>
              )}

              {analise.recomendacoes.length > 0 && (
                <div className="pt-2 border-t border-emerald-200/60 dark:border-emerald-800/40 space-y-1">
                  <span className="text-[11px] font-bold text-amber-600 dark:text-amber-400 block">
                    Sugestões de Otimização:
                  </span>
                  {analise.recomendacoes.map((r, i) => (
                    <div key={i} className="text-xs text-slate-600 dark:text-slate-300 flex items-start gap-1.5">
                      <Sparkles size={13} className="text-amber-500 mt-0.5 shrink-0" />
                      <span>{r}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Mapa de Calor dos Palpites da Galera */}
            {analise.rankingPalpites.length > 0 && (
              <div className="p-4 rounded-xl bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800/50 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300 flex items-center gap-1.5">
                    <Users size={14} />
                    <span>Dezenas Mais Pedidas nos Palpites ({analise.totalPalpitesAnalisados})</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEstrategia('palpites');
                      handleGerarNovo('palpites', qtdDezenas);
                      setActiveTab('gerador');
                    }}
                    className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-500 text-white cursor-pointer"
                  >
                    Montar jogo com as mais votadas
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {analise.rankingPalpites.slice(0, 12).map((item) => (
                    <div
                      key={item.num}
                      className="flex items-center gap-1.5 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-xl text-xs font-semibold border border-amber-200/80"
                    >
                      <span className="w-6 h-6 rounded-full bg-amber-500 text-white font-extrabold flex items-center justify-center text-[11px]">
                        {String(item.num).padStart(2, '0')}
                      </span>
                      <span className="text-amber-900 dark:text-amber-300 text-[11px]">
                        {item.votos} {item.votos === 1 ? 'voto' : 'votos'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Dezenas Mais Frequentes nos Jogos */}
            {analise.frequenciaDezenas.length > 0 && (
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 block">
                  Dezenas Mais Repetidas nos Volantes Oficiais:
                </span>
                <div className="flex flex-wrap gap-2">
                  {analise.frequenciaDezenas.slice(0, 10).map((f) => (
                    <div
                      key={f.num}
                      className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-xl text-xs font-semibold"
                    >
                      <span className="w-6 h-6 rounded-full bg-emerald-600 text-white font-extrabold flex items-center justify-center text-[11px]">
                        {f.num < 10 ? `0${f.num}` : f.num}
                      </span>
                      <span className="text-slate-500 text-[11px]">{f.count}x</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <p className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-slate-800 pt-3">
              {analise.notaTransparencia}
            </p>
          </div>
        )}

        {/* Footer com botão de ação */}
        <div className="p-4 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-400">
            {activeTab === 'gerador'
              ? 'Combinação pronta para preencher no volante'
              : `Análise atualizada com ${analise.totalJogos} jogo(s)`}
          </span>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition cursor-pointer"
            >
              Fechar
            </button>

            {activeTab === 'gerador' && (
              <button
                type="button"
                onClick={handleAplicar}
                className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl shadow-xs transition-all duration-150 flex items-center gap-1.5 active:scale-[0.98] cursor-pointer"
              >
                <Check size={16} />
                <span>Preencher no Volante</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
