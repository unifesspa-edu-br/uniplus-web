import { beforeEach, describe, expect, it } from 'vitest';

import type { DocumentoAvaliado } from './documentos-avaliados';
import { documentoRepetido } from './documentos-avaliados.testing';
import {
  bloco,
  configurarOBloco,
  entradasDoBloco,
  FORMULARIO,
  montarOBloco,
  naTela,
  nestaFase,
} from './documentos-da-inscricao.testing';
import { COMPOSICAO_FAMILIAR, TRES_PESSOAS } from './documentos-por-pessoa.testing';
import type { EnvioDeDocumentos } from './envio-de-documentos';
import { CenarioDoEnvio } from './envio-do-documento.testing';

const COM_A_FAMILIA = {
  ...FORMULARIO,
  coleta: { ...FORMULARIO.coleta, grupos: [COMPOSICAO_FAMILIAR] },
};

/** O RG que vale para várias pessoas num cartão só, com a situação de cada uma. */
const rgDe = (ocorrenciaId: string, rotulo: string): DocumentoAvaliado => ({
  ...documentoRepetido('RG', ocorrenciaId, rotulo === 'Enviado' ? 'SATISFEITA' : 'PENDENTE'),
  situacao: { rotulo, variante: rotulo === 'Enviado' ? 'success' : 'warning' },
});

describe('a situação no cartão do documento que junta pessoas', () => {
  beforeEach(configurarOBloco);

  const montar = (envio: EnvioDeDocumentos | null, ...documentos: DocumentoAvaliado[]) => {
    const fixture = montarOBloco(
      {
        ...entradasDoBloco(naTela(nestaFase(...documentos)), envio, null),
        inicial: { grupos: TRES_PESSOAS },
      },
      COM_A_FAMILIA,
    );
    return bloco(fixture.nativeElement as HTMLElement);
  };
  const geral = (tela: HTMLElement) =>
    tela.querySelector('.lista-de-documentos__situacao')?.textContent?.trim() ?? null;
  const porPessoa = (tela: HTMLElement) =>
    [...tela.querySelectorAll('insc-situacao-por-pessoa li')].map((linha) =>
      [...linha.children].map((parte) => parte.textContent?.trim()),
    );
  const dosDois = [rgDe('o1', 'Enviado'), rgDe('o2', 'Pendente')];

  it('com envio, diz a de cada pessoa uma vez, sem etiqueta geral', () => {
    const tela = montar(new CenarioDoEnvio().envio, ...dosDois);

    expect(porPessoa(tela)).toEqual([
      ['RG — Você', 'Enviado'],
      ['RG — Marina Exemplo', 'Pendente'],
    ]);
    expect(geral(tela)).toBeNull();
    expect(tela.querySelector('insc-envio-do-documento ui-tag')).toBeNull();
  });

  it('na lista que só informa, diz a situação numa etiqueta só', () => {
    const tela = montar(null, ...dosDois);

    expect(geral(tela)).toBe('Pendente');
    expect(porPessoa(tela)).toEqual([]);
  });

  /** Quantas vezes o cartão diz o texto, contado o que só o leitor de tela ouve. */
  const vezes = (tela: HTMLElement, texto: string): number =>
    (tela.querySelector('.lista-de-documentos__item')?.textContent ?? '').split(texto).length - 1;
  const PEDIDO = 'Exigido pelas suas respostas';
  const PELAS_RESPOSTAS = 'Pode ser exigido, conforme as respostas';
  const POR_FASE = 'Pode ser exigido, conforme uma fase posterior do processo';

  it('pedido de uma e não de outra, cada situação aparece uma vez', () => {
    const tela = montar(
      new CenarioDoEnvio().envio,
      documentoRepetido('RG', 'o1'),
      documentoRepetido('RG', 'o2', 'PODE_SER_EXIGIDO'),
    );

    expect(geral(tela)).toBe(PEDIDO);
    expect(vezes(tela, PEDIDO)).toBe(1);
    expect(vezes(tela, PELAS_RESPOSTAS)).toBe(1);
  });

  it('sem pedido de ninguém e com situações diferentes, o título as diz, sem etiqueta', () => {
    const tela = montar(
      null,
      documentoRepetido('RG', 'o1', 'PODE_SER_EXIGIDO'),
      documentoRepetido('RG', 'o2', 'DEPENDE_DE_FASE_POSTERIOR'),
    );

    expect(geral(tela)).toBeNull();
    expect(vezes(tela, PELAS_RESPOSTAS)).toBe(1);
    expect(vezes(tela, POR_FASE)).toBe(1);
  });

  it('pedido de uma pessoa só, usa a etiqueta do cartão', () => {
    const tela = montar(new CenarioDoEnvio().envio, rgDe('o2', 'Pendente'));

    expect(geral(tela)).toBe('Pendente');
    expect(porPessoa(tela)).toEqual([]);
  });
});
