import { Bolao, Jogo, PalpiteParticipante } from '../types/index.js';
import { getModalidadeInfo } from '../constants/lotteryCatalog.js';
import { combinacao } from './lotteryEngine.js';

/**
 * Estatísticas históricas reais da Mega da Virada (concursos especiais desde 2009)
 * As dezenas mais sorteadas historicamente na Mega da Virada:
 * 10 (5 vezes), 05 (4 vezes), 03 (3 vezes), 36 (3 vezes), 33 (3 vezes), 34 (3 vezes), 42 (3 vezes)
 */
export const DEZENAS_HISTORICAS_VIRADA = [10, 5, 3, 36, 33, 34, 42, 58, 11, 20, 35, 56];

export interface ProbabilidadeBolao {
  modalidade: string;
  universoNumeros: number;
  minimoDezenas: number;
  maximoDezenas: number;
  apostasSimplesEquivalentes: number;
  chanceSimplesUmEm: number;
  chancePrincipalUmEm: number;
  multiplicadorChance: number;
  jogosTrocoCount: number;
}

export interface AnaliseAntidivisao {
  indice: number; // 0 a 100 (quanto maior, menor tendência de dividir prêmio com combinações populares)
  nivel: 'Excelente' | 'Bom' | 'Moderado' | 'Atenção';
  percentualDatas: number; // % de dezenas <= 31 (quando universo > 31)
  sequenciasLongas: number; // quantidade de jogos com 3+ números consecutivos
  explicacao: string;
}

export interface PoolCoverageAnalysis {
  modalidade: string;
  universoNumeros: number;
  totalJogos: number;
  totalDezenasJogadas: number;
  dezenasUnicasCobertas: number[];
  percentualCobertura: number;
  dezenasNaoJogadas: number[];
  frequenciaDezenas: { num: number; count: number }[];
  paresCount: number;
  imparesCount: number;
  proporcaoParesImpares: string;
  dezenasHistoricasPresentes: number[];
  probabilidade: ProbabilidadeBolao;
  antidivisao: AnaliseAntidivisao;
  rankingPalpites: { num: number; votos: number }[];
  totalPalpitesAnalisados: number;
  diagnosticoIa: string;
  pontosFortes: string[];
  recomendacoes: string[];
  notaTransparencia: string;
}

function contarSequenciasLongas(dezenas: number[]): boolean {
  const sorted = [...dezenas].sort((a, b) => a - b);
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) {
      run++;
      if (run >= 3) return true;
    } else {
      run = 1;
    }
  }
  return false;
}

export function agregarPalpites(
  palpites: Pick<PalpiteParticipante, 'dezenas'>[] = [],
  universoNumeros = 60,
): { num: number; votos: number }[] {
  const contagem: Record<number, number> = {};
  for (const p of palpites) {
    const unicos = new Set(p.dezenas);
    for (const d of unicos) {
      if (Number.isInteger(d) && d >= 1 && d <= universoNumeros) {
        contagem[d] = (contagem[d] || 0) + 1;
      }
    }
  }
  return Object.entries(contagem)
    .map(([num, votos]) => ({ num: Number(num), votos }))
    .sort((a, b) => b.votos - a.votos || a.num - b.num);
}

export function analisarCoberturaBolao(
  jogos: Jogo[],
  modalidade: string = 'Mega-Sena',
  palpites: Pick<PalpiteParticipante, 'dezenas'>[] = [],
): PoolCoverageAnalysis {
  const info = getModalidadeInfo(modalidade);
  const universo = info.universoNumeros;

  // Jogos da modalidade principal (jogos de troco em outra loteria são contabilizados separadamente)
  const jogosPrincipais = jogos.filter(
    (j) =>
      !j.modalidade_especifica ||
      getModalidadeInfo(j.modalidade_especifica).modalidadeBase === info.modalidadeBase,
  );
  const jogosTrocoCount = jogos.filter((j) => j.tipo_jogo === 'troco').length;

  const dezenasContagem: Record<number, number> = {};
  let totalDezenas = 0;
  let totalPares = 0;
  let totalImpares = 0;
  let dezenasDatas = 0;
  let sequenciasLongas = 0;
  let apostasSimplesEquivalentes = 0;

  jogosPrincipais.forEach((j) => {
    const validas = Array.from(
      new Set(j.dezenas.filter((d) => Number.isInteger(d) && d >= 1 && d <= universo)),
    );
    if (validas.length >= info.minimoDezenas) {
      apostasSimplesEquivalentes += combinacao(validas.length, info.minimoDezenas);
    }
    if (contarSequenciasLongas(validas)) {
      sequenciasLongas++;
    }
    validas.forEach((d) => {
      dezenasContagem[d] = (dezenasContagem[d] || 0) + 1;
      totalDezenas++;
      if (d % 2 === 0) totalPares++;
      else totalImpares++;
      if (d <= 31) dezenasDatas++;
    });
  });

  const dezenasUnicas = Object.keys(dezenasContagem)
    .map(Number)
    .sort((a, b) => a - b);

  const todas = Array.from({ length: universo }, (_, i) => i + 1);
  const dezenasNaoJogadas = todas.filter((d) => !dezenasContagem[d]);

  const frequencia = Object.entries(dezenasContagem)
    .map(([num, count]) => ({ num: Number(num), count }))
    .sort((a, b) => b.count - a.count || a.num - b.num);

  const isMega = info.modalidadeBase === 'Mega-Sena';
  const dezenasHistoricasPresentes = isMega
    ? dezenasUnicas.filter((d) => DEZENAS_HISTORICAS_VIRADA.includes(d))
    : [];

  const percentualCobertura = Math.round((dezenasUnicas.length / universo) * 100);

  // Probabilidade combinada real
  const chanceSimplesUmEm = Math.max(1, combinacao(universo, info.minimoDezenas));
  const chancePrincipalUmEm =
    apostasSimplesEquivalentes > 0
      ? Math.max(1, Math.round(chanceSimplesUmEm / apostasSimplesEquivalentes))
      : chanceSimplesUmEm;

  const probabilidade: ProbabilidadeBolao = {
    modalidade: info.nome,
    universoNumeros: universo,
    minimoDezenas: info.minimoDezenas,
    maximoDezenas: info.maximoDezenas,
    apostasSimplesEquivalentes,
    chanceSimplesUmEm,
    chancePrincipalUmEm,
    multiplicadorChance: apostasSimplesEquivalentes,
    jogosTrocoCount,
  };

  // Índice Antidivisão de Prêmio (honesto: mede popularidade da combinação, não chance de sorteio)
  const percentualDatas = totalDezenas > 0 ? Math.round((dezenasDatas / totalDezenas) * 100) : 0;
  let indiceAntidivisao = 100;
  if (totalDezenas === 0) {
    indiceAntidivisao = 0;
  } else {
    if (universo > 31) {
      const proporcaoIdealDatas = Math.round((31 / universo) * 100);
      const excessoDatas = Math.max(0, percentualDatas - (proporcaoIdealDatas + 10));
      indiceAntidivisao -= Math.min(45, Math.round(excessoDatas * 1.4));
    }
    indiceAntidivisao -= Math.min(30, sequenciasLongas * 12);
    const multiplos5 = dezenasUnicas.filter((d) => d % 5 === 0).length;
    if (dezenasUnicas.length >= 6 && multiplos5 / dezenasUnicas.length > 0.35) {
      indiceAntidivisao -= 15;
    }
    indiceAntidivisao = Math.max(15, Math.min(100, indiceAntidivisao));
  }

  const nivelAntidivisao: AnaliseAntidivisao['nivel'] =
    indiceAntidivisao >= 80
      ? 'Excelente'
      : indiceAntidivisao >= 65
        ? 'Bom'
        : indiceAntidivisao >= 45
          ? 'Moderado'
          : 'Atenção';

  const explicacaoAntidivisao =
    totalDezenas === 0
      ? 'Cadastre ao menos um jogo para avaliar se as combinações evitam padrões muito jogados.'
      : universo > 31 && percentualDatas > 65
        ? `${percentualDatas}% das dezenas estão entre 01 e 31 (datas de aniversário). A chance de sair é idêntica, mas em caso de prêmio tende a dividir com mais acertadores.`
        : sequenciasLongas > 0
          ? `Detectamos ${sequenciasLongas} jogo(s) com 3 ou mais números seguidos. Variar as dezenas ajuda a reduzir divisão de prêmio com apostas populares.`
          : 'Boa distribuição fora de padrões clichês (datas 01–31 e sequências longas), o que favorece prêmios menos divididos em caso de acerto.';

  const antidivisao: AnaliseAntidivisao = {
    indice: indiceAntidivisao,
    nivel: nivelAntidivisao,
    percentualDatas,
    sequenciasLongas,
    explicacao: explicacaoAntidivisao,
  };

  // Palpites da galera
  const rankingPalpites = agregarPalpites(palpites, universo);

  // Diagnóstico Inteligente
  const pontosFortes: string[] = [];
  const recomendacoes: string[] = [];

  if (apostasSimplesEquivalentes > 1) {
    pontosFortes.push(
      `Poder de fogo real: ${apostasSimplesEquivalentes.toLocaleString('pt-BR')} apostas simples equivalentes (${apostasSimplesEquivalentes}x mais chances que um volante comum).`,
    );
  }

  if (percentualCobertura >= 40) {
    pontosFortes.push(
      `Excelente cobertura de cartela: ${dezenasUnicas.length} de ${universo} dezenas distintas (${percentualCobertura}% da cartela coberta).`,
    );
  } else if (jogosPrincipais.length > 0) {
    recomendacoes.push(
      `Cobertura atual em ${percentualCobertura}% (${dezenasUnicas.length}/${universo}). Vale diversificar novas apostas com dezenas ainda não exploradas.`,
    );
  }

  const propPares = Math.round((totalPares / (totalDezenas || 1)) * 100);
  if (totalDezenas > 0) {
    if (propPares >= 40 && propPares <= 60) {
      pontosFortes.push(
        `Equilíbrio estatístico saudável: ${propPares}% dezenas pares e ${100 - propPares}% ímpares.`,
      );
    } else if (propPares > 60) {
      recomendacoes.push(
        `Predominância de números pares (${propPares}%). Nos próximos jogos, vale equilibrar com mais dezenas ímpares.`,
      );
    } else {
      recomendacoes.push(
        `Predominância de números ímpares (${100 - propPares}%). Nos próximos jogos, vale equilibrar com mais dezenas pares.`,
      );
    }
  }

  if (universo > 31 && totalDezenas > 0 && percentualDatas <= 60) {
    pontosFortes.push(
      `Bom índice antidivisão (${indiceAntidivisao}/100): evita concentração excessiva em números de calendário (01–31).`,
    );
  } else if (universo > 31 && totalDezenas > 0 && percentualDatas > 65) {
    recomendacoes.push(
      `Muitas dezenas entre 01 e 31 (${percentualDatas}%). Incluir dezenas acima de 31 reduz a chance de dividir o prêmio com outros apostadores.`,
    );
  }

  if (isMega) {
    if (dezenasHistoricasPresentes.length >= 4) {
      pontosFortes.push(
        `Alinhamento com a história da Virada: ${dezenasHistoricasPresentes.length} das dezenas mais sorteadas estão presentes.`,
      );
    } else if (jogosPrincipais.length > 0) {
      recomendacoes.push(
        `Dezenas tradicionais da Virada ainda pouco presentes (ex.: ${DEZENAS_HISTORICAS_VIRADA.slice(0, 5)
          .map((n) => String(n).padStart(2, '0'))
          .join(', ')}).`,
      );
    }
  }

  if (rankingPalpites.length > 0) {
    const topVotadas = rankingPalpites.slice(0, 5).map((r) => r.num);
    const jaUsadas = topVotadas.filter((n) => dezenasUnicas.includes(n)).length;
    if (jaUsadas >= Math.min(3, topVotadas.length)) {
      pontosFortes.push(
        `Palpites do grupo bem representados: ${jaUsadas} das ${topVotadas.length} dezenas mais votadas pela turma já estão nos jogos.`,
      );
    } else {
      recomendacoes.push(
        `A turma votou bastante em ${topVotadas
          .filter((n) => !dezenasUnicas.includes(n))
          .map((n) => String(n).padStart(2, '0'))
          .join(', ')}. Use a estratégia "Voz da Galera" para aproveitar os palpites.`,
      );
    }
  }

  const diagnosticoIa =
    jogosPrincipais.length === 0
      ? `Nenhum jogo de ${info.nome} cadastrado ainda. Use o gerador abaixo ou o planejador para montar a primeira combinação.`
      : percentualCobertura >= 35
        ? `Bolão bem estruturado em ${info.nome}: ${apostasSimplesEquivalentes}x mais chances que uma aposta simples (1 em ${chancePrincipalUmEm.toLocaleString('pt-BR')}), cobrindo ${percentualCobertura}% da cartela com índice antidivisão ${nivelAntidivisao.toLowerCase()} (${indiceAntidivisao}/100).`
        : `Estratégia concentrada (${percentualCobertura}% da cartela coberta, ${apostasSimplesEquivalentes}x de multiplicador). Adicionar jogos com dezenas inexploradas amplia a cobertura sem repetir números.`;

  const notaTransparencia =
    'Transparência matemática: todos os números têm exatamente a mesma chance em cada sorteio. As métricas abaixo otimizam cobertura de cartela, aproveitamento dos palpites do grupo e redução de divisão de prêmio.';

  return {
    modalidade: info.nome,
    universoNumeros: universo,
    totalJogos: jogosPrincipais.length,
    totalDezenasJogadas: totalDezenas,
    dezenasUnicasCobertas: dezenasUnicas,
    percentualCobertura,
    dezenasNaoJogadas,
    frequenciaDezenas: frequencia,
    paresCount: totalPares,
    imparesCount: totalImpares,
    proporcaoParesImpares: `${totalPares} pares / ${totalImpares} ímpares`,
    dezenasHistoricasPresentes,
    probabilidade,
    antidivisao,
    rankingPalpites,
    totalPalpitesAnalisados: palpites.length,
    diagnosticoIa,
    pontosFortes,
    recomendacoes,
    notaTransparencia,
  };
}

export type EstrategiaTipo = 'equilibrio' | 'historica' | 'espalhada' | 'fechamento' | 'palpites';

export interface JogoEstrategicoGerado {
  dezenas: number[];
  estrategia: EstrategiaTipo;
  titulo: string;
  explicacao: string;
  estatisticas: {
    pares: number;
    impares: number;
    quadrantes: { q1: number; q2: number; q3: number; q4: number };
    acimaDe31: number;
    apostasSimplesEquivalentes: number;
  };
}

export interface GerarJogoOpcoes {
  modalidade?: string;
  palpites?: Pick<PalpiteParticipante, 'dezenas'>[];
}

/**
 * Gerador de Apostas Inteligentes compatível com Mega-Sena (6 a 20 dezenas) e demais modalidades Caixa
 */
export function gerarJogoEstrategico(
  tipo: EstrategiaTipo,
  qtdDezenas: number = 6,
  dezenasExistentes: number[] = [],
  opcoes: GerarJogoOpcoes = {},
): JogoEstrategicoGerado {
  const info = getModalidadeInfo(opcoes.modalidade || 'Mega-Sena');
  const universo = info.universoNumeros;
  const qtd = Math.min(info.maximoDezenas, Math.max(info.minimoDezenas, qtdDezenas));
  const dezenasSelecionadas = new Set<number>();
  let titulo = '';
  let explicacao = '';

  const pickRandom = (pool: number[]) => pool[Math.floor(Math.random() * pool.length)];

  if (tipo === 'palpites') {
    titulo = 'Voz da Galera (Palpites do Grupo)';
    const ranking = agregarPalpites(opcoes.palpites || [], universo);
    if (ranking.length > 0) {
      explicacao =
        'Prioriza as dezenas mais pedidas pelos participantes do bolão e completa o volante com boa dispersão para evitar aglomeração.';
      for (const item of ranking) {
        if (dezenasSelecionadas.size < qtd) {
          dezenasSelecionadas.add(item.num);
        }
      }
    } else {
      explicacao =
        'Ainda não há palpites enviados pela turma — geramos uma combinação equilibrada entre dezenas altas e baixas como ponto de partida.';
    }
    while (dezenasSelecionadas.size < qtd) {
      dezenasSelecionadas.add(Math.floor(Math.random() * universo) + 1);
    }
  } else if (tipo === 'historica') {
    titulo =
      info.modalidadeBase === 'Mega-Sena'
        ? 'Estratégia dos Campeões da Virada'
        : `Estratégia Equilibrada · ${info.nome}`;
    explicacao =
      info.modalidadeBase === 'Mega-Sena'
        ? 'Combina dezenas historicamente frequentes na Mega da Virada (como 10, 05, 03, 36 e 34) com dezenas altas acima de 31 para evitar padrões clichês.'
        : `Seleciona dezenas bem distribuídas dentro do universo de 01 a ${universo} da ${info.nome}.`;

    if (info.modalidadeBase === 'Mega-Sena') {
      const historicasEmbaralhadas = [...DEZENAS_HISTORICAS_VIRADA].sort(() => Math.random() - 0.5);
      for (const d of historicasEmbaralhadas) {
        if (dezenasSelecionadas.size < Math.min(qtd - 2, 4)) {
          dezenasSelecionadas.add(d);
        }
      }
    }

    while (dezenasSelecionadas.size < qtd) {
      dezenasSelecionadas.add(Math.floor(Math.random() * universo) + 1);
    }
  } else if (tipo === 'espalhada') {
    titulo = 'Dispersão por Quadrantes (Antidivisão)';
    explicacao = `Distribui as dezenas de forma homogênea pelos 4 blocos da cartela (01 a ${universo}), evitando sequências coladas e concentração apenas em datas de aniversário.`;

    const bloco = Math.ceil(universo / 4);
    const quadrantes = [0, 1, 2, 3]
      .map((i) => {
        const inicio = i * bloco + 1;
        const fim = Math.min(universo, (i + 1) * bloco);
        return Array.from({ length: Math.max(0, fim - inicio + 1) }, (_, idx) => inicio + idx);
      })
      .filter((q) => q.length > 0);

    let qIdx = 0;
    let guard = 0;
    while (dezenasSelecionadas.size < qtd && guard < 500) {
      const quad = quadrantes[qIdx % quadrantes.length];
      dezenasSelecionadas.add(pickRandom(quad));
      qIdx++;
      guard++;
    }
    while (dezenasSelecionadas.size < qtd) {
      dezenasSelecionadas.add(Math.floor(Math.random() * universo) + 1);
    }
  } else if (tipo === 'fechamento') {
    titulo = 'Fechamento com Dezenas Inexploradas';
    explicacao =
      'Seleciona prioritariamente dezenas que ainda NÃO foram jogadas em nenhuma outra aposta do bolão, maximizando a cobertura total da cartela.';

    const naoJogadas = Array.from({ length: universo }, (_, i) => i + 1)
      .filter((d) => !dezenasExistentes.includes(d))
      .sort(() => Math.random() - 0.5);

    for (const d of naoJogadas) {
      if (dezenasSelecionadas.size < qtd) {
        dezenasSelecionadas.add(d);
      }
    }

    while (dezenasSelecionadas.size < qtd) {
      dezenasSelecionadas.add(Math.floor(Math.random() * universo) + 1);
    }
  } else {
    // tipo === 'equilibrio'
    titulo = 'Equilíbrio Matemático (Pares & Ímpares)';
    explicacao =
      'Garante paridade balanceada (metade pares, metade ímpares) e espalhamento natural pela cartela — o perfil que ocorre na maioria dos sorteios.';

    const pares = Array.from({ length: Math.floor(universo / 2) }, (_, i) => (i + 1) * 2);
    const impares = Array.from({ length: Math.ceil(universo / 2) }, (_, i) => i * 2 + 1);

    const metadePares = Math.floor(qtd / 2);
    const metadeImpares = qtd - metadePares;

    while (Array.from(dezenasSelecionadas).filter((d) => d % 2 === 0).length < metadePares) {
      dezenasSelecionadas.add(pickRandom(pares));
    }
    while (Array.from(dezenasSelecionadas).filter((d) => d % 2 !== 0).length < metadeImpares) {
      dezenasSelecionadas.add(pickRandom(impares));
    }
  }

  const dezenas = Array.from(dezenasSelecionadas).sort((a, b) => a - b);
  const paresCount = dezenas.filter((d) => d % 2 === 0).length;
  const imparesCount = dezenas.length - paresCount;

  const bloco = Math.ceil(universo / 4);
  const q1 = dezenas.filter((d) => d >= 1 && d <= bloco).length;
  const q2 = dezenas.filter((d) => d > bloco && d <= bloco * 2).length;
  const q3 = dezenas.filter((d) => d > bloco * 2 && d <= bloco * 3).length;
  const q4 = dezenas.filter((d) => d > bloco * 3).length;
  const acimaDe31 = dezenas.filter((d) => d > 31).length;
  const apostasSimplesEquivalentes = combinacao(dezenas.length, info.minimoDezenas);

  return {
    dezenas,
    estrategia: tipo,
    titulo,
    explicacao,
    estatisticas: {
      pares: paresCount,
      impares: imparesCount,
      quadrantes: { q1, q2, q3, q4 },
      acimaDe31,
      apostasSimplesEquivalentes,
    },
  };
}

/**
 * Gera um resumo editorial claro ("Raio-X do Bolão") para participantes e compartilhamento.
 */
export function gerarResumoNarrativoBolao(params: {
  bolao: Pick<Bolao, 'nome' | 'modalidade' | 'concurso_numero' | 'valor_cota'>;
  totalParticipantes: number;
  cotasPagas: number;
  cotasTotais: number;
  jogos: Jogo[];
  analise?: PoolCoverageAnalysis;
}): string {
  const { bolao, totalParticipantes, cotasPagas, cotasTotais, jogos } = params;
  const analise = params.analise ?? analisarCoberturaBolao(jogos, bolao.modalidade);
  const arrecadado = cotasPagas * bolao.valor_cota;
  const arrecadadoFmt = arrecadado.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });

  const jogosPrincipais = jogos.filter((j) => j.tipo_jogo !== 'troco');
  const jogosTroco = jogos.filter((j) => j.tipo_jogo === 'troco');

  const baseResumo =
    cotasTotais > 0
      ? `O bolão soma ${totalParticipantes} participante(s) com ${cotasPagas} de ${cotasTotais} cota(s) confirmada(s) (${arrecadadoFmt} em caixa).`
      : `Bolão aberto para ${bolao.modalidade} (Concurso #${bolao.concurso_numero}), com cota de ${bolao.valor_cota.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}.`;

  if (jogosPrincipais.length === 0 && jogosTroco.length === 0) {
    return `${baseResumo} Os volantes oficiais serão registrados pelo organizador conforme o fechamento do caixa.`;
  }

  const partesJogos: string[] = [];
  if (jogosPrincipais.length > 0) {
    const mult = analise.probabilidade.multiplicadorChance;
    const multTxt =
      mult > 1
        ? ` — equivalente a ${mult.toLocaleString('pt-BR')} apostas simples (${mult}x mais chances que um jogo comum)`
        : '';
    partesJogos.push(
      `Já temos ${jogosPrincipais.length} volante(s) registrado(s) cobrindo ${analise.percentualCobertura}% da cartela (${analise.dezenasUnicasCobertas.length}/${analise.universoNumeros} dezenas)${multTxt}.`,
    );
  }
  if (jogosTroco.length > 0) {
    partesJogos.push(
      `Além disso, ${jogosTroco.length} jogo(s) de troco foram adicionados com prêmio dividido igualmente entre todas as cotas pagas.`,
    );
  }

  return `${baseResumo} ${partesJogos.join(' ')}`;
}
