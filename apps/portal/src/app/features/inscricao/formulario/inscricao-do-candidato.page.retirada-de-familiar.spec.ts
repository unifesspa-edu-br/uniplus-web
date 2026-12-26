import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import {
  type AvaliacaoDaInscricaoDto,
  BlocoSistemaCodigo,
  InscricoesApi,
  TipoPaginaFormularioCodigo,
} from '@uniplus/shared-data/selecao';

import { EnvioDeDocumentosDaInscricao } from './envio-de-documentos-da-inscricao';
import { criarApiSimulada } from './envio-de-documentos-da-inscricao.testing';
import {
  CAIO,
  MARINA,
  comNomesDaFamilia,
  documentosDaFamilia,
} from './familia-com-documentos.page.testing';
import {
  CenarioDaInscricao,
  RESPONDIDA,
  SEM_DERIVACAO,
  botao,
  inscricao,
  ok,
} from './inscricao-do-candidato.page.testing';
import {
  FORMULARIO_DE_INSCRICAO_MOCK,
  comFormulario,
  comoEnum,
} from './inscricao-do-candidato.testing';
import { formularioComGrupo } from './recusa-de-grupo.page.testing';

function comDocumentos() {
  const base = comNomesDaFamilia(formularioComGrupo(false, true));
  const pagina = {
    codigo: 'DOCUMENTOS',
    codigoNasRegras: null,
    ordem: 3,
    tipo: comoEnum(TipoPaginaFormularioCodigo.BLOCO),
    bloco: comoEnum(BlocoSistemaCodigo.COMPROVACAO_DOCUMENTAL),
    apresentacao: { titulo: 'Documentos', descricao: null, aviso: null },
  };
  return comFormulario(base, { paginas: [...base.formulario.paginas, pagina] });
}

const AVALIACAO: AvaliacaoDaInscricaoDto = {
  ...SEM_DERIVACAO,
  documentos: {
    fases: [
      {
        faseId: FORMULARIO_DE_INSCRICAO_MOCK.faseId ?? '',
        codigo: 'INSCRICAO',
        ordem: 1,
        documentos: documentosDaFamilia('INSCRICAO'),
        pendencias: [],
      },
    ],
  },
};

describe('retirada de familiar com documentos anexados, na inscrição', () => {
  let cenario: CenarioDaInscricao;
  let tela: HTMLElement;

  beforeEach(async () => {
    cenario = CenarioDaInscricao.preparar();
    TestBed.configureTestingModule({
      providers: [
        EnvioDeDocumentosDaInscricao,
        { provide: InscricoesApi, useValue: criarApiSimulada() },
        { provide: SignedUploadClient, useValue: {} },
      ],
    });
    cenario.servico.formularios = [comDocumentos()];
    cenario.servico.inscricao = inscricao({
      ...RESPONDIDA,
      grupos: { FAMILIA: [MARINA, CAIO] },
      avaliacao: AVALIACAO,
    });
    cenario.servico.avaliar = () => ok(AVALIACAO);
    tela = await cenario.abrir();
  });

  afterEach(() => cenario.encerrar());

  const noDialogo = (seletor: string): HTMLElement =>
    tela.querySelector(`insc-remocao-da-ocorrencia ${seletor}`) as HTMLElement;
  const pessoas = (): string[] =>
    [...tela.querySelectorAll('.formulario-candidato__ocorrencia-titulo')].map(
      (titulo) => titulo.textContent?.trim() ?? '',
    );
  const enviosComArquivo = async (): Promise<number> => {
    await cenario.irAoPasso(tela, 'Documentos');
    return tela.querySelectorAll('insc-envio-do-documento .uni-uploader__item').length;
  };

  async function pedirARetiradaDaMarina(): Promise<void> {
    await cenario.clicar(botao(tela, 'Remover Marina Exemplo'));
  }

  it('pergunta antes, e desistir mantém a pessoa e os arquivos dela', async () => {
    await pedirARetiradaDaMarina();

    expect(noDialogo('dialog').textContent).toContain(
      '2 documentos já anexados de Marina Exemplo deixam de ser enviados com a inscrição.',
    );
    await cenario.clicar(noDialogo('[data-testid="confirm-dialog-cancel"]'));
    expect(pessoas()).toEqual(['Marina Exemplo', 'Caio Exemplo']);
    expect(await enviosComArquivo()).toBe(4);
  });

  it('ao confirmar, retira a pessoa e os documentos dela e mantém os das outras', async () => {
    await pedirARetiradaDaMarina();
    await cenario.clicar(noDialogo('[data-testid="confirm-dialog-confirm"]'));

    expect(pessoas()).toEqual(['Caio Exemplo']);
    expect(document.activeElement).toBe(tela.querySelector('fieldset > legend'));
    await cenario.clicar(botao(tela, 'Salvar rascunho'));
    expect(cenario.servico.salvos[0].grupos?.['FAMILIA']?.map((p) => p.id)).toEqual([CAIO.id]);
    expect(await enviosComArquivo()).toBe(1);
  });
});
