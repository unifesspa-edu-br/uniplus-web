import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type ConsultaDeVinculoDto,
  type FormularioDaConvocacaoResumoDto,
  SituacaoDoVinculoAtivoCodigo as Situacao,
} from '@uniplus/shared-data/selecao';
import { aparelhoNoFuso } from '@uniplus/shared-testing';

import { type MomentoDaVerificacao, avisoDeVinculo } from './aviso-de-vinculo';
import { ABERTO, ENCERRADO, NAO_ABERTO, comEnvio, consultaDeVinculo } from './convocacao.testing';

const PENDENTE =
  'Ainda não conseguimos verificar se você tem vínculo ativo de graduação na Unifesspa. Você pode continuar preenchendo. Se algum documento obrigatório depender dessa resposta, o envio só será aceito depois da verificação: use «Verificar de novo».';
const FORA_DO_PRAZO = consultaDeVinculo(Situacao.PENDENTE, { podeVerificar: false });

function avisoCom(
  consulta: ConsultaDeVinculoDto,
  resumo: FormularioDaConvocacaoResumoDto = ABERTO,
  ajustes: Partial<MomentoDaVerificacao> = {},
) {
  return avisoDeVinculo({
    consulta,
    resumo,
    estevePendente: false,
    verificando: false,
    ...ajustes,
  });
}

describe('o aviso do vínculo de graduação', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('não diz nada quando o edital não cita o vínculo', () => {
    expect(avisoCom(consultaDeVinculo(Situacao.NAO_SE_APLICA))).toBeNull();
  });

  it('enquanto verifica, diz o que está fazendo', () => {
    const verificando = { verificando: true };
    expect(avisoCom(consultaDeVinculo(Situacao.PENDENTE), ABERTO, verificando)).toEqual({
      variante: 'info',
      texto: 'Verificando se você tem vínculo ativo de graduação na Unifesspa…',
      verificacao: 'em-curso',
    });
  });

  it('pendente com o prazo aberto, oferece verificar de novo', () => {
    expect(avisoCom(consultaDeVinculo(Situacao.PENDENTE))).toEqual({
      variante: 'warning',
      texto: PENDENTE,
      verificacao: 'oferecida',
    });
  });

  it('quem diz se pode verificar é a API, e não a situação do prazo', () => {
    expect(avisoCom(FORA_DO_PRAZO)).toMatchObject({ texto: PENDENTE, verificacao: 'sem-oferta' });
  });

  it('pendente antes do prazo, manda abrir a página de novo durante ele', () => {
    expect(avisoCom(FORA_DO_PRAZO, NAO_ABERTO)).toEqual({
      variante: 'info',
      texto:
        'Abra esta página de novo durante o prazo de envio: é então que verificamos se você tem vínculo ativo de graduação na Unifesspa.',
      verificacao: 'sem-oferta',
    });
  });

  it('pendente depois do prazo, diz quando ele terminou, no horário de Belém', () => {
    aparelhoNoFuso('America/Sao_Paulo');

    expect(avisoCom(FORA_DO_PRAZO, ENCERRADO)).toEqual({
      variante: 'warning',
      texto:
        'O prazo de envio terminou em 04/02/2027, 18:00, horário de Belém, e não conseguimos verificar se você tem vínculo ativo de graduação na Unifesspa. Não é mais possível verificar nem enviar por aqui.',
      verificacao: 'sem-oferta',
    });
  });

  it('sem a data do fim, a frase continua inteira', () => {
    expect(avisoCom(FORA_DO_PRAZO, { ...ENCERRADO, fimDoEnvio: null })?.texto).toMatch(
      /^O prazo de envio terminou, e não conseguimos verificar/,
    );
  });

  it('com vínculo, dá a data da verificação em Belém e aponta a lista de documentos', () => {
    expect(avisoCom(consultaDeVinculo(Situacao.COM_VINCULO))).toEqual({
      variante: 'info',
      texto:
        'Você tem vínculo ativo de graduação na Unifesspa, conforme verificação de 29/01/2027. Veja na lista de documentos o que o edital pede nesse caso.',
      verificacao: 'sem-oferta',
    });
  });

  it('com vínculo sem a data, a frase continua inteira', () => {
    const semData = consultaDeVinculo(Situacao.COM_VINCULO, { consultadaEm: null });
    expect(avisoCom(semData)?.texto).toMatch(
      /^Você tem vínculo ativo de graduação na Unifesspa\. Veja/,
    );
  });

  it('sem vínculo, só diz o resultado a quem estava com a verificação pendente', () => {
    const semVinculo = consultaDeVinculo(Situacao.SEM_VINCULO);

    expect(avisoCom(semVinculo)).toBeNull();
    expect(avisoCom(semVinculo, ABERTO, { estevePendente: true })).toEqual({
      variante: 'success',
      texto: 'Verificação concluída. Não encontramos vínculo ativo de graduação na Unifesspa.',
      verificacao: 'sem-oferta',
    });
  });

  it.each([
    ['pendente sem poder verificar', FORA_DO_PRAZO],
    ['sem vínculo depois da pendência', consultaDeVinculo(Situacao.SEM_VINCULO)],
  ])('com o formulário já enviado, não mostra o aviso de %s', (_, consulta) => {
    expect(avisoCom(consulta, comEnvio(ABERTO), { estevePendente: true })).toBeNull();
  });

  it('com o formulário já enviado e a verificação possível, continua oferecendo', () => {
    const consulta = consultaDeVinculo(Situacao.PENDENTE);
    expect(avisoCom(consulta, comEnvio(ABERTO))).toMatchObject({ verificacao: 'oferecida' });
  });
});
