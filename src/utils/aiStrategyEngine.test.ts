import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agregarPalpites,
  analisarCoberturaBolao,
  gerarJogoEstrategico,
  gerarResumoNarrativoBolao,
} from './aiStrategyEngine';
import { Jogo, PalpiteParticipante } from '../types';

test('analisarCoberturaBolao correctly calculates unique numbers and coverage %', () => {
  const jogos: Jogo[] = [
    { id: '1', bolao_id: 'b', dezenas: [5, 10, 18, 34, 42, 59], criado_em: '2026-12-01' },
    { id: '2', bolao_id: 'b', dezenas: [5, 10, 18, 25, 34, 42], criado_em: '2026-12-02' },
  ];

  const analise = analisarCoberturaBolao(jogos);
  assert.equal(analise.totalJogos, 2);
  assert.equal(analise.totalDezenasJogadas, 12);
  // Unique numbers: 5, 10, 18, 25, 34, 42, 59 = 7 numbers
  assert.equal(analise.dezenasUnicasCobertas.length, 7);
  assert.equal(analise.percentualCobertura, Math.round((7 / 60) * 100));
  assert.ok(analise.diagnosticoIa.length > 0);
  assert.equal(analise.probabilidade.apostasSimplesEquivalentes, 2);
  assert.equal(analise.probabilidade.multiplicadorChance, 2);
});

test('gerarJogoEstrategico produces 6 to 20 unique numbers adhering to strategy', () => {
  const jogoEquilibrio = gerarJogoEstrategico('equilibrio', 6);
  assert.equal(jogoEquilibrio.dezenas.length, 6);
  jogoEquilibrio.dezenas.forEach((d) => {
    assert.ok(d >= 1 && d <= 60);
  });
  assert.equal(new Set(jogoEquilibrio.dezenas).size, 6);
  assert.equal(jogoEquilibrio.estatisticas.pares, 3);
  assert.equal(jogoEquilibrio.estatisticas.impares, 3);
  assert.equal(jogoEquilibrio.estatisticas.apostasSimplesEquivalentes, 1);

  const jogoHistorico = gerarJogoEstrategico('historica', 7);
  assert.equal(jogoHistorico.dezenas.length, 7);
  assert.equal(new Set(jogoHistorico.dezenas).size, 7);
  assert.equal(jogoHistorico.estatisticas.apostasSimplesEquivalentes, 7);

  const jogoEspalhado = gerarJogoEstrategico('espalhada', 8);
  assert.equal(jogoEspalhado.dezenas.length, 8);
  assert.equal(new Set(jogoEspalhado.dezenas).size, 8);
  assert.equal(jogoEspalhado.estatisticas.apostasSimplesEquivalentes, 28);

  // Mega-Sena até 20 dezenas (regra oficial Caixa)
  const jogo20 = gerarJogoEstrategico('equilibrio', 20, [], { modalidade: 'Mega da Virada' });
  assert.equal(jogo20.dezenas.length, 20);
  assert.equal(new Set(jogo20.dezenas).size, 20);
  assert.equal(jogo20.estatisticas.apostasSimplesEquivalentes, 38760);
});

test('analisarCoberturaBolao calcula probabilidade real e suporta Lotofácil e Quina', () => {
  const jogosMega: Jogo[] = [
    { id: '1', bolao_id: 'b', dezenas: [4, 17, 29, 38, 44, 52, 59], criado_em: '2026-12-01' }, // 7 dezenas = 7x
    { id: '2', bolao_id: 'b', dezenas: [3, 11, 22, 33, 41, 48, 53, 60], criado_em: '2026-12-01' }, // 8 dezenas = 28x
  ];
  const analiseMega = analisarCoberturaBolao(jogosMega, 'Mega da Virada');
  assert.equal(analiseMega.probabilidade.apostasSimplesEquivalentes, 35);
  assert.equal(analiseMega.probabilidade.multiplicadorChance, 35);
  assert.equal(analiseMega.probabilidade.chanceSimplesUmEm, 50063860);
  assert.equal(analiseMega.probabilidade.chancePrincipalUmEm, Math.round(50063860 / 35));

  const jogoLotofacil = gerarJogoEstrategico('equilibrio', 16, [], { modalidade: 'Lotofácil' });
  assert.equal(jogoLotofacil.dezenas.length, 16);
  assert.ok(jogoLotofacil.dezenas.every((d) => d >= 1 && d <= 25));
  assert.equal(jogoLotofacil.estatisticas.apostasSimplesEquivalentes, 16);

  const jogoQuina = gerarJogoEstrategico('espalhada', 7, [], { modalidade: 'Quina' });
  assert.equal(jogoQuina.dezenas.length, 7);
  assert.ok(jogoQuina.dezenas.every((d) => d >= 1 && d <= 80));
  assert.equal(jogoQuina.estatisticas.apostasSimplesEquivalentes, 21);
});

test('índice antidivisão penaliza datas (01-31) e sequências longas frente a combinações espalhadas', () => {
  const jogoCliché: Jogo[] = [
    { id: '1', bolao_id: 'b', dezenas: [1, 2, 3, 10, 15, 20], criado_em: '2026-12-01' },
  ];
  const jogoEspalhado: Jogo[] = [
    { id: '2', bolao_id: 'b', dezenas: [4, 17, 29, 38, 47, 58], criado_em: '2026-12-01' },
  ];

  const aCliche = analisarCoberturaBolao(jogoCliché, 'Mega da Virada');
  const aEspalhado = analisarCoberturaBolao(jogoEspalhado, 'Mega da Virada');

  assert.equal(aCliche.antidivisao.percentualDatas, 100);
  assert.equal(aCliche.antidivisao.sequenciasLongas, 1);
  assert.ok(aEspalhado.antidivisao.indice > aCliche.antidivisao.indice + 25);
  assert.equal(aEspalhado.antidivisao.nivel, 'Excelente');
});

test('mapa de calor de palpites e estratégia Voz da Galera priorizam dezenas mais votadas', () => {
  const palpites: Pick<PalpiteParticipante, 'dezenas'>[] = [
    { dezenas: [7, 13, 42, 58, 7] }, // duplicata no mesmo palpite conta só 1 voto
    { dezenas: [7, 42, 58] },
    { dezenas: [7, 42, 19] },
  ];

  const ranking = agregarPalpites(palpites, 60);
  assert.equal(ranking[0].num, 7);
  assert.equal(ranking[0].votos, 3);
  assert.equal(ranking[1].num, 42);
  assert.equal(ranking[1].votos, 3);
  assert.equal(ranking[2].num, 58);
  assert.equal(ranking[2].votos, 2);

  const jogoGalera = gerarJogoEstrategico('palpites', 6, [], {
    modalidade: 'Mega da Virada',
    palpites,
  });
  assert.equal(jogoGalera.dezenas.length, 6);
  assert.ok(jogoGalera.dezenas.includes(7));
  assert.ok(jogoGalera.dezenas.includes(42));
  assert.ok(jogoGalera.dezenas.includes(58));
});

test('gerarResumoNarrativoBolao gera narrativa clara com jogos, multiplicador e troco', () => {
  const bolao = {
    nome: 'Bolão mega da virada',
    modalidade: 'Mega da Virada',
    concurso_numero: 3100,
    valor_cota: 25,
  };
  const jogos: Jogo[] = [
    { id: '1', bolao_id: 'b', dezenas: [4, 17, 29, 38, 44, 52, 59], criado_em: '2026-12-01' },
    {
      id: '2',
      bolao_id: 'b',
      dezenas: [1, 2, 3, 4, 5],
      criado_em: '2026-12-01',
      tipo_jogo: 'troco',
      modalidade_especifica: 'Quina',
    },
  ];

  const resumo = gerarResumoNarrativoBolao({
    bolao,
    totalParticipantes: 11,
    cotasPagas: 16,
    cotasTotais: 16,
    jogos,
  });

  assert.ok(resumo.includes('11 participante(s)'));
  assert.ok(resumo.includes('16 de 16 cota(s)'));
  assert.ok(resumo.includes('7x mais chances'));
  assert.ok(resumo.includes('1 jogo(s) de troco'));
  assert.ok(resumo.includes('dividido igualmente'));
});
