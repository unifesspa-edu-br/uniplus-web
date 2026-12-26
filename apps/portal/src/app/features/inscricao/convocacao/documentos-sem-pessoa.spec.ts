import { afterEach, describe, expect, it } from 'vitest';
import { SituacaoDoDocumentoCodigo } from '@uniplus/shared-data/selecao';

import {
  LAUDO,
  PaginaComDocumentos,
  RENDA,
  abertoComDocumentos,
  documentoPedido,
  documentosDaFase,
} from './documentos-da-convocacao.testing';
import { semEspacos } from './formulario-da-convocacao.page.testing';

describe('o documento de pessoa que o formulário não tem', () => {
  let pagina: PaginaComDocumentos;

  afterEach(() => pagina.encerrar());

  it('avisa, pelo nome, o documento de pessoa que o formulário não tem', async () => {
    const dePessoa = (ocorrenciaId: string) =>
      documentoPedido(RENDA, { exigenciaId: `renda-${ocorrenciaId}`, ocorrenciaId });
    pagina = await PaginaComDocumentos.abrir(
      abertoComDocumentos(1, {
        documentos: documentosDaFase(
          documentoPedido(LAUDO),
          dePessoa('pessoa-de-outro-formulario'),
          dePessoa('outra-de-outro-formulario'),
        ),
      }),
    );

    const texto = semEspacos(pagina.tela);
    expect(texto).toContain(`documento de pessoa da família não identificada: ${RENDA}.`);
    expect(texto).toContain('Procure o atendimento do processo seletivo.');
  });

  it('avisa o documento de pessoa desconhecida que só a lista nova pede, e só se pendente', async () => {
    const dePessoa = (nome: string, situacao?: SituacaoDoDocumentoCodigo) =>
      documentoPedido(nome, {
        ocorrenciaId: `pessoa-de-fora-${nome}`,
        ...(situacao && { situacao: { codigo: situacao, rotulo: situacao } }),
      });
    pagina = await PaginaComDocumentos.abrir();
    pagina.digitar('ESCOLA', 'Escola Nova');
    await pagina.atender(
      await pagina.pedidoDaPrevia(),
      documentosDaFase(
        dePessoa(RENDA),
        dePessoa(LAUDO, SituacaoDoDocumentoCodigo.PODE_SER_EXIGIDO),
      ),
    );

    expect(semEspacos(pagina.tela)).toContain(`não identificada: ${RENDA}.`);
  });

  it('não avisa o documento de pessoa desconhecida que não é preciso enviar', async () => {
    const dispensado = documentoPedido(RENDA, {
      ocorrenciaId: 'pessoa-de-fora',
      dispensadoPeloGrupo: true,
    });
    pagina = await PaginaComDocumentos.abrir(
      abertoComDocumentos(1, {
        documentos: documentosDaFase(documentoPedido(LAUDO), dispensado),
      }),
    );

    expect(semEspacos(pagina.tela)).not.toContain('pessoa da família não identificada');
  });

  it('não avisa o documento de outro formulário nem o de outra fase', async () => {
    const deFora = { ocorrenciaId: 'pessoa-de-fora' };
    const { fases } = documentosDaFase(
      documentoPedido(LAUDO, { ...deFora, formularioCodigo: 'INSCRICAO' }),
    );
    const [outraFase] = documentosDaFase(documentoPedido(RENDA, deFora)).fases;
    pagina = await PaginaComDocumentos.abrir(
      abertoComDocumentos(1, {
        documentos: { fases: [...fases, { ...outraFase, faseId: 'outra-fase', ordem: 2 }] },
      }),
    );

    expect(semEspacos(pagina.tela)).not.toContain('pessoa da família não identificada');
    expect(pagina.anuncios()).not.toContain('Há documento que esta página não mostra');
  });

  it('sem documento de pessoa desconhecida, não há aviso', async () => {
    pagina = await PaginaComDocumentos.abrir();

    expect(semEspacos(pagina.tela)).not.toContain('pessoa da família não identificada');
  });
});
