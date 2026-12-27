import { afterEach, describe, expect, it } from 'vitest';
import { CenarioDaListaDeInscricoes, INSCRICOES } from './inscricao-lista.page.testing';
import { apiOk } from '@uniplus/shared-core/http';
import { HttpHeaders } from '@angular/common/http';
import { of } from 'rxjs';

describe('acesso aos recursos pela lista de inscrições', () => {
  const cenario = CenarioDaListaDeInscricoes.preparar();
  afterEach(() => cenario.restaurar());

  it('oferece o link para inscrições enviadas na lista e nos cartões', async () => {
    cenario.listarRecursos.mockReturnValue(
      of(
        apiOk(
          [
            {
              prazoDeRecursoId: 'prazo',
              resultado: {
                tipoCodigo: 'RESULTADO',
                tipoNome: 'Resultado',
                ciclo: 1,
                publicadoEm: '2027-01-26T21:00:00Z',
              },
              prazo: {
                inicioDaAdmissao: '2027-01-26T21:00:00Z',
                inicioDaContagem: '2027-01-27T03:00:00Z',
                encerraEm: '2027-01-29T03:00:00Z',
              },
              decisoesContestaveis: [],
              recurso: null,
              impedimento: null,
              podeApresentar: true,
              podeAlterar: false,
            },
          ],
          200,
          new HttpHeaders(),
        ),
      ),
    );
    await cenario.carregar(INSCRICOES);
    expect(cenario.itens()[0].querySelector('a[href$="/recursos"]')).toBeNull();
    expect(cenario.itens()[1].querySelector('a[href$="/recursos"]')?.getAttribute('href')).toBe(
      '/inscricao/p2/recursos',
    );
    cenario.escolherVisao('cards');
    await cenario.assentar();
    expect(cenario.tela().querySelector('article a[href="/inscricao/p2/recursos"]')).not.toBeNull();
  });
});
