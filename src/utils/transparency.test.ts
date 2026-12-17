import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  maskPhone,
  calculateSha256,
  generateCanonicalManifest,
  buildWhatsAppIndividualParticipantLinkMessage,
  buildWhatsAppProofSubmissionUrl,
  buildWhatsAppShareMessage,
  buildWhatsAppReminderGroupMessage,
  buildWhatsAppIndividualReminderMessage,
  buildWhatsAppAdminBackupMessage,
  buildWhatsAppGamesReadyIndividualMessage,
  buildRegrasSugeridasBolao,
  type TomMensagem,
} from './transparency';
import { mockBolao, mockParticipantes, mockJogos } from '../mocks/initialData';

test('maskPhone conceals sensitive digits according to LGPD', () => {
  assert.equal(maskPhone('(11) 98765-4321'), '(11) 9****-4321');
  assert.equal(maskPhone('(21) 99876-1234'), '(21) 9****-1234');
});

test('calculateSha256 produces valid 64-char hexadecimal digest', async () => {
  const hash = await calculateSha256('teste-manifesto-bolao');
  assert.equal(hash.length, 64);
  assert.match(hash, /^[a-f0-9]{64}$/);
});

test('generateCanonicalManifest produces stable and sorted output', () => {
  const manifest1 = generateCanonicalManifest(mockBolao, mockParticipantes, mockJogos);
  const manifest2 = generateCanonicalManifest(mockBolao, mockParticipantes, mockJogos);
  assert.equal(manifest1, manifest2);
  assert.ok(manifest1.includes('bolao-mega-2026'));
  assert.ok(manifest1.includes('Kelvin Castro'));
});

test('buildWhatsAppProofSubmissionUrl creates proper direct whatsapp link', () => {
  const url = buildWhatsAppProofSubmissionUrl(
    '(11) 98765-4321',
    'Mariana Rios',
    'Mega da Virada 2026',
    2,
    100.00
  );
  assert.ok(url.startsWith('https://wa.me/5511987654321?text='));
  assert.ok(url.includes('Mariana%20Rios'));
});

test('buildWhatsAppIndividualParticipantLinkMessage formats participant invite message without leaking PIX before acceptance', () => {
  const msg = buildWhatsAppIndividualParticipantLinkMessage(
    mockParticipantes[1],
    mockBolao,
    'https://bolao.app/#cota-cot_mariana'
  );
  assert.ok(msg.includes('Mariana Rios'));
  assert.ok(msg.includes('https://bolao.app/#cota-cot_mariana'));
  assert.ok(!msg.includes('kelvin.organizador@pix.com.br'));
});

test('todos os tons de mensagem preservam link exclusivo e não vazam chave PIX antes do aceite', () => {
  const tons: TomMensagem[] = ['equilibrado', 'descontraido', 'direto', 'urgente'];
  const publicUrl = 'https://bolao.app/#b-bolao-mega-2026';
  const personalUrl = 'https://bolao.app/#cota-bolao-mega-2026.tok_mariana';
  const pendentes = mockParticipantes.filter((p) => p.status_pagamento !== 'Pago');

  for (const tom of tons) {
    const share = buildWhatsAppShareMessage(mockBolao, mockParticipantes, mockJogos, publicUrl, tom);
    assert.ok(share.includes(publicUrl), `share (${tom}) deve incluir link público`);
    assert.ok(!share.includes(mockBolao.chave_pix_organizador), `share (${tom}) não pode vazar PIX`);

    const group = buildWhatsAppReminderGroupMessage(mockBolao, pendentes, publicUrl, tom);
    assert.ok(group.includes(publicUrl), `group (${tom}) deve incluir link público`);
    assert.ok(!group.includes(mockBolao.chave_pix_organizador), `group (${tom}) não pode vazar PIX`);

    const indiv = buildWhatsAppIndividualReminderMessage(mockParticipantes[1], mockBolao, personalUrl, tom);
    assert.ok(indiv.includes(personalUrl), `individual (${tom}) deve incluir link exclusivo`);
    assert.ok(!indiv.includes(mockBolao.chave_pix_organizador), `individual (${tom}) não pode vazar PIX`);
  }
});

test('buildWhatsAppAdminBackupMessage inclui link admin e alerta de confidencialidade', () => {
  const adminUrl = 'https://bolao.app/#admin-segredo123';
  const msg = buildWhatsAppAdminBackupMessage(mockBolao, adminUrl);
  assert.ok(msg.includes(adminUrl));
  assert.ok(msg.includes('NÃO COMPARTILHE'));
  assert.ok(msg.includes(mockBolao.nome));
});

test('buildRegrasSugeridasBolao gera regras completas e específicas para Mega da Virada', () => {
  const regras = buildRegrasSugeridasBolao({
    nome: 'Bolão mega da virada',
    modalidade: 'Mega da Virada',
    concurso_numero: 3100,
    valor_cota: 25,
    data_limite: '2026-12-28T23:59:00.000Z',
    nome_organizador: 'Kelvin Castro',
  });
  assert.ok(regras.length >= 6);
  const texto = regras.join('\n');
  assert.ok(texto.includes('Concurso #3100'));
  assert.ok(texto.includes('R$ 25.00'));
  assert.ok(texto.includes('Kelvin Castro'));
  assert.ok(texto.includes('não acumula'));
  assert.ok(texto.includes('troco'));
});

test('buildWhatsAppGamesReadyIndividualMessage inclui link exclusivo, jogos e comprovantes', () => {
  const personalUrl = 'https://bolao.app/#cota-bolao-mega-2026.tok_pago';
  const bolaoComComp = {
    ...mockBolao,
    comprovantes_gerais: [
      {
        id: 'c1',
        titulo: 'Recibo lotérica',
        foto_url: 'receipt:' + 'a'.repeat(64),
        criado_em: '2026-12-17T18:00:00.000Z',
      },
    ],
  };
  const msg = buildWhatsAppGamesReadyIndividualMessage(
    mockParticipantes[0],
    bolaoComComp,
    mockJogos,
    personalUrl,
    'descontraido',
  );
  assert.ok(msg.includes(mockParticipantes[0].nome));
  assert.ok(msg.includes(personalUrl));
  assert.ok(msg.includes('comprovante') || msg.includes('Comprovantes'));
  assert.ok(!msg.includes(mockBolao.chave_pix_organizador));
});
