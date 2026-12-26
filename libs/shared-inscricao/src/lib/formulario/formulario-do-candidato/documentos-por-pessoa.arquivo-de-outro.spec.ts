import type { ComponentFixture } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { DocumentoAvaliado } from './documentos-avaliados';
import { documentoRepetido } from './documentos-avaliados.testing';
import {
  arquivoVerificado,
  configurarOBloco,
  entradasDoBloco,
  FORMULARIO,
  montarOBloco,
  naTela,
  nestaFase,
} from './documentos-da-inscricao.testing';
import { COMPOSICAO_FAMILIAR, daPessoa, TRES_PESSOAS } from './documentos-por-pessoa.testing';
import { ehCampoDeDocumento } from './envio-de-documentos';
import { CenarioDoEnvio } from './envio-do-documento.testing';
import type { FormularioDoCandidatoComponent } from './formulario-do-candidato';

const HISTORICO = 'Histórico escolar';
const PESSOAS = ['o2', 'o3'] as const;
type Situacao = 'EM_VERIFICACAO' | 'VERIFICADO' | 'RECUSADO';

/** O histórico é pedido fora dos grupos, na escolha única da família; a matrícula usa o arquivo dele. */
const documentosCom = (situacao?: Situacao): DocumentoAvaliado[] =>
  PESSOAS.flatMap((pessoa) => {
    const atendido = situacao === 'VERIFICADO' ? 'SATISFEITA' : 'PENDENTE';
    const arquivo = { ...arquivoVerificado(`historico-${pessoa}`), situacao: situacao as Situacao };
    return [
      {
        ...documentoRepetido(HISTORICO, pessoa, atendido),
        arquivos: situacao === undefined ? [] : [arquivo],
      },
      daPessoa('Matrícula', pessoa, {
        exigenciaDeEnvioId: `exigencia-${HISTORICO}`,
        situacao: atendido,
      }),
    ];
  });

describe('o documento da pessoa que usa o arquivo de outro, pedido fora do grupo dela', () => {
  let fixture: ComponentFixture<FormularioDoCandidatoComponent>;

  beforeEach(() => configurarOBloco());
  afterEach(() => fixture.nativeElement.remove());

  const titulos = (...documentos: DocumentoAvaliado[]): (string | undefined)[] => {
    const envio = new CenarioDoEnvio().envio;
    fixture = montarOBloco(
      {
        ...entradasDoBloco(naTela(nestaFase(...documentos)), envio, null),
        inicial: { grupos: TRES_PESSOAS },
      },
      { ...FORMULARIO, coleta: { ...FORMULARIO.coleta, grupos: [COMPOSICAO_FAMILIAR] } },
    );
    const grupos = (fixture.nativeElement as HTMLElement).querySelectorAll('ui-recolhivel');
    return [...grupos].map((g) => g.querySelector('button')?.textContent?.trim());
  };
  const queFaltam = (): readonly string[] =>
    fixture.componentInstance
      .pendenciasPorSecao()
      .flatMap(({ itens }) => itens.map((item) => item.campo))
      .filter(ehCampoDeDocumento);

  it('sem o arquivo, falta em cada pessoa, e a lista pede o arquivo de cada uma', () => {
    expect(titulos(...documentosCom())).toEqual([
      'Marina Exemplo: falta 1 de 1',
      'Caio Exemplo: falta 1 de 1',
    ]);
    expect(queFaltam()).toEqual(PESSOAS.map((p) => `documentos.exigencia-${HISTORICO}.${p}`));
  });

  it('com o arquivo em verificação, o título de cada pessoa diz isso', () => {
    expect(titulos(...documentosCom('EM_VERIFICACAO'))).toEqual([
      'Marina Exemplo: 1 de 1 enviado, 1 em verificação',
      'Caio Exemplo: 1 de 1 enviado, 1 em verificação',
    ]);
    expect(queFaltam()).toEqual([]);
  });

  it('com o arquivo aceito, não falta', () => {
    expect(titulos(...documentosCom('VERIFICADO'))).toEqual([
      'Marina Exemplo: 1 de 1 enviado',
      'Caio Exemplo: 1 de 1 enviado',
    ]);
    expect(queFaltam()).toEqual([]);
  });

  it('com o arquivo recusado, falta de novo, e o título o aponta', () => {
    expect(titulos(...documentosCom('RECUSADO'))).toEqual([
      'Marina Exemplo: falta 1 de 1, 1 recusado',
      'Caio Exemplo: falta 1 de 1, 1 recusado',
    ]);
    expect(queFaltam()).toHaveLength(2);
  });

  it('o arquivo a mais em verificação não segura a seção com o obrigatório já atendido', () => {
    const extra = { ...arquivoVerificado('extra'), situacao: 'EM_VERIFICACAO' as const };
    const cpf = daPessoa('CPF', 'o2', {
      situacao: 'SATISFEITA',
      arquivos: [arquivoVerificado('cpf'), extra],
    });

    expect(titulos(cpf)).toEqual(['Marina Exemplo: 1 de 1 enviado']);
    expect(fixture.nativeElement.textContent).not.toContain('Aguarde a verificação');
    expect(fixture.componentInstance.haArquivoEmVerificacao()).toBe(true);
  });
});
