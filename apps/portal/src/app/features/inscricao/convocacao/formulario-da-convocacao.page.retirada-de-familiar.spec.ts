import { afterEach, describe, expect, it } from 'vitest';

import {
  CAIO,
  MARINA,
  comNomesDaFamilia,
  documentosDaFamilia,
} from '../formulario/familia-com-documentos.page.testing';
import {
  COM_DOCUMENTOS,
  PaginaComDocumentos,
  abertoComDocumentos,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { corpoDe, semEspacos } from './formulario-da-convocacao.page.testing';

const DA_FAMILIA = abertoComDocumentos(1, {
  formulario: comNomesDaFamilia(COM_DOCUMENTOS),
  grupos: { FAMILIA: [MARINA, CAIO] },
  documentos: documentosDaFase(...documentosDaFamilia('HABILITACAO')),
});

describe('retirada de familiar com documentos anexados, no formulário da convocação', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  const noDialogo = (seletor: string): HTMLElement =>
    pagina.tela.querySelector(`insc-remocao-da-ocorrencia ${seletor}`) as HTMLElement;
  const pessoas = (): string[] =>
    [...pagina.tela.querySelectorAll('.formulario-candidato__ocorrencia-titulo')].map(semEspacos);

  async function pedirARetiradaDaMarina(): Promise<void> {
    pagina = await PaginaComDocumentos.abrir(DA_FAMILIA);
    pagina.clicar('Remover Marina Exemplo');
    await pagina.assentar();
  }

  async function responderAoDialogo(acao: 'cancel' | 'confirm'): Promise<void> {
    noDialogo(`[data-testid="confirm-dialog-${acao}"]`).click();
    await pagina.assentar();
  }

  it('pergunta antes, e desistir mantém a pessoa e os arquivos dela', async () => {
    await pedirARetiradaDaMarina();

    expect(semEspacos(noDialogo('dialog'))).toContain(
      '2 documentos já anexados de Marina Exemplo deixam de ser enviados com o formulário.',
    );
    await responderAoDialogo('cancel');
    expect(pessoas()).toEqual(['Marina Exemplo', 'Caio Exemplo']);
    await pagina.irAosDocumentos();
    expect(pagina.documentos()).toHaveLength(3);
  });

  it('ao confirmar, retira a pessoa e os documentos dela e mantém os das outras', async () => {
    await pedirARetiradaDaMarina();
    await responderAoDialogo('confirm');

    expect(pessoas()).toEqual(['Caio Exemplo']);
    await pagina.irAosDocumentos();
    expect(pagina.documentos()).toEqual(['Renda — Caio Exemplo']);
    expect(semEspacos(pagina.documento('Renda — Caio Exemplo'))).toContain('Arquivo');
    expect(corpoDe(pagina.salvar()).grupos?.['FAMILIA']?.map((p) => p.id)).toEqual([CAIO.id]);
  });
});
