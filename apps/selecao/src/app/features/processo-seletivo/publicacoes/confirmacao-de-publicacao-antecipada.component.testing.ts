import { TestBed } from '@angular/core/testing';
import {
  DocumentosEAtosDoProcessoApi,
  type ProdutoPrevistoDto,
} from '@uniplus/shared-data/selecao';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ConfirmacaoDePublicacaoAntecipadaComponent } from './confirmacao-de-publicacao-antecipada.component';
import { item } from './publicar-documento.component.testing';

export const inicio = '2027-02-10T12:00:00Z';

function criarProduto() {
  return item({
    cabeRecurso: true,
    prazoPrevistoDoRecurso: { inicio, fim: '2027-02-12T12:00:00Z' },
  });
}

function abrir(inicial = criarProduto()) {
  const fixture = TestBed.createComponent(ConfirmacaoDePublicacaoAntecipadaComponent);
  fixture.componentRef.setInput('processoId', 'processo');
  fixture.componentRef.setInput('modo', {
    tipo: 'previsto',
    faseId: 'fase',
    item: inicial,
    politica: null,
    corrigido: null,
  });
  fixture.componentRef.setInput('aberto', true);
  fixture.detectChanges();
  return fixture;
}

function criarResposta(produto: ProdutoPrevistoDto) {
  return (data: string | null, atual = produto) => ({
    ok: true,
    data: { fases: [{ id: 'fase', inicioDaFase: data, produtos: [atual], etapas: [] }] },
  });
}

export function criarConfirmacaoDeTeste() {
  const produto = criarProduto();
  const resposta = criarResposta(produto);
  const consultar = vi.fn().mockReturnValue(of(resposta(inicio)));
  TestBed.configureTestingModule({
    providers: [
      { provide: DocumentosEAtosDoProcessoApi, useValue: { obterProdutosPrevistos: consultar } },
    ],
  });
  return { produto, consultar, resposta, abrir };
}
