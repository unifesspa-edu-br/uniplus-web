import { HttpHeaders } from '@angular/common/http';
import { apiOk } from '@uniplus/shared-core/http';
import { errorResult, mockProblemDetails } from '@uniplus/shared-testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConducaoDoWizard } from './editor/conducao-do-wizard.service';
import { RepeticaoDaGravacao } from './editor/repeticao-da-gravacao.service';
import { IDS_DO_MOTIVO_DA_EDICAO } from './editor/motivos-da-edicao-do-processo';
import { MotivoDaEdicaoDoProcesso } from './editor/motivo-da-edicao-do-processo.service';
import { configurarPagina, montarPagina } from './processo-seletivo.page.testing';
import { GravacaoDoProcesso } from './wizard/shared/gravacao/gravacao-do-processo';
import { TEXTO_DA_ACAO_EM_ANDAMENTO } from './wizard/shared/motivo-da-indisponibilidade/texto-da-acao-em-andamento';
import { MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO } from './wizard/shared/motivo-da-indisponibilidade/motivo-atual-da-edicao-do-processo';
import { ReleituraDosIdentificadores } from './wizard/passos/cronograma/servicos/releitura-dos-identificadores.service';

type Montagem = ReturnType<typeof montarPagina>;

function rodape(montagem: Montagem): HTMLElement {
  return (montagem.fixture.nativeElement as HTMLElement).querySelector(
    '.wiz-footer',
  ) as HTMLElement;
}

function botao(montagem: Montagem, rotulo: string): HTMLButtonElement {
  const pagina = montagem.fixture.nativeElement as HTMLElement;
  const botoes = [...pagina.querySelectorAll('button')];
  return botoes.find((elemento) => elemento.textContent?.includes(rotulo)) as HTMLButtonElement;
}

/** O botão de avançar, seja qual for o rótulo que o passo dá a ele. */
function botaoDeAvanco(montagem: Montagem): HTMLButtonElement {
  return rodape(montagem).querySelector('.btn--primary') as HTMLButtonElement;
}

function elementoDoMotivo(montagem: Montagem, id: string | null): HTMLElement | null {
  const pagina = montagem.fixture.nativeElement as HTMLElement;
  return id === null ? null : pagina.querySelector<HTMLElement>(`[id="${id}"]`);
}

function idsRepetidos(montagem: Montagem): string[] {
  const ids = [...(montagem.fixture.nativeElement as HTMLElement).querySelectorAll('[id]')].map(
    (elemento) => elemento.id,
  );
  return ids.filter((id, indice) => ids.indexOf(id) !== indice);
}

/** A gravação fica sem resposta; a nova leitura do processo, se houver, falha. */
async function gravarSemResposta(montagem: Montagem): Promise<void> {
  const injetor = montagem.fixture.debugElement.injector;
  vi.spyOn(injetor.get(RepeticaoDaGravacao)['releitura'], 'reler').mockResolvedValue('falhou');
  const falha = errorResult(mockProblemDetails({ status: 503, code: 'erro' }));
  let tentativas = 0;
  await injetor
    .get(GravacaoDoProcesso)
    .gravarPasso(
      'taxa',
      { valor: 1 },
      () => of(++tentativas === 1 ? falha : apiOk(undefined, 204, new HttpHeaders())),
      'Pagamento',
    );
  montagem.fixture.detectChanges();
}

describe('Motivo dos controles do assistente', () => {
  beforeEach(configurarPagina);

  it('fornece o motivo atual da edição', async () => {
    const montagem = montarPagina();
    const injetor = montagem.fixture.debugElement.injector;
    const motivo = injetor.get(MotivoDaEdicaoDoProcesso);
    const motivoAtual = injetor.get(MOTIVO_ATUAL_DA_EDICAO_DO_PROCESSO);
    expect(motivoAtual()).toBeNull();
    expect(motivoAtual()).toBe(motivo.idDoMotivo());
    await gravarSemResposta(montagem);
    expect(motivoAtual()).toBe(IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
    expect(motivoAtual()).toBe(motivo.idDoMotivo());
  });

  describe('com uma ação em andamento', () => {
    function emAndamento() {
      const montagem = montarPagina();
      montagem.store.goTo(2);
      montagem.store.salvando.set(true);
      montagem.fixture.detectChanges();
      return montagem;
    }

    it.each([
      ['Anterior', (montagem: Montagem) => botao(montagem, 'Anterior')],
      ['de avançar', botaoDeAvanco],
    ])('o botão %s fica no Tab com aria-disabled e aponta para o motivo', (_nome, obter) => {
      const montagem = emAndamento();
      const controle = obter(montagem);
      expect(controle.disabled).toBe(false);
      expect(controle.getAttribute('aria-disabled')).toBe('true');
      expect(controle.getAttribute('aria-describedby')).toBe(
        IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
      );
    });

    it('o motivo é o texto único da ação em andamento, só para leitor de tela e sem região viva', () => {
      const montagem = emAndamento();
      const motivo = elementoDoMotivo(montagem, IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
      expect(motivo?.textContent).toBe(TEXTO_DA_ACAO_EM_ANDAMENTO);
      expect(motivo?.closest('.sr-only')).not.toBeNull();
      expect(motivo?.closest('[role]')).toBeNull();
    });

    it('o clique em Anterior é recusado e o foco fica no botão', () => {
      const montagem = emAndamento();
      const anterior = botao(montagem, 'Anterior');
      anterior.focus();
      anterior.click();
      expect(montagem.store.passoAtual()).toBe(2);
      expect(document.activeElement).toBe(anterior);
    });

    it('sem ação em andamento os botões não trazem aria-disabled nem aria-describedby', () => {
      const montagem = emAndamento();
      montagem.store.salvando.set(false);
      montagem.fixture.detectChanges();
      for (const controle of [botao(montagem, 'Anterior'), botaoDeAvanco(montagem)]) {
        expect(controle.hasAttribute('aria-disabled')).toBe(false);
        expect(controle.hasAttribute('aria-describedby')).toBe(false);
      }
      expect(elementoDoMotivo(montagem, IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento)).toBeNull();
    });

    it('avançar recusa o pedido enquanto a regra de deliberação está indisponível', async () => {
      const montagem = montarPagina();
      const avancar = vi.spyOn(
        montagem.fixture.debugElement.injector.get(ConducaoDoWizard),
        'avancar',
      );
      Object.defineProperty(montagem.page, 'regraIndisponivel', { value: () => true });
      await montagem.page.nextOrPublish();
      expect(avancar).not.toHaveBeenCalled();
    });
  });

  describe('com o botão acionado ou indisponível', () => {
    it('«Repetir a gravação» leva o foco ao rodapé quando sai da tela', async () => {
      const montagem = montarPagina();
      await gravarSemResposta(montagem);
      const repetir = botao(montagem, 'Repetir a gravação');
      repetir.focus();
      repetir.click();
      montagem.fixture.detectChanges();
      expect(repetir.isConnected).toBe(false);
      expect(document.activeElement).toBe(rodape(montagem));
    });

    it('«Repetir a gravação» indisponível diz o motivo e recusa o clique', async () => {
      const montagem = montarPagina();
      await gravarSemResposta(montagem);
      const injetor = montagem.fixture.debugElement.injector;
      const repetirDaGravacao = vi.spyOn(injetor.get(RepeticaoDaGravacao), 'repetirGravacao');
      injetor.get(GravacaoDoProcesso).enviando.set(true);
      montagem.fixture.detectChanges();
      const repetir = botao(montagem, 'Repetir a gravação');
      repetir.click();
      expect(repetir.getAttribute('aria-disabled')).toBe('true');
      expect(repetir.getAttribute('aria-describedby')).toBe(
        IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
      );
      expect(repetirDaGravacao).not.toHaveBeenCalled();
    });

    it('«Tentar leitura novamente» indisponível diz o motivo e não lê de novo', () => {
      const montagem = montarPagina();
      const leitura = vi.spyOn(
        montagem.fixture.debugElement.injector.get(RepeticaoDaGravacao)['releitura'],
        'reler',
      );
      montagem.store.releituraPendente.set(true);
      montagem.store.salvando.set(true);
      montagem.fixture.detectChanges();
      const tentar = botao(montagem, 'Tentar leitura novamente');
      tentar.focus();
      tentar.click();
      expect(tentar.disabled).toBe(false);
      expect(tentar.getAttribute('aria-disabled')).toBe('true');
      expect(tentar.getAttribute('aria-describedby')).toBe(IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
      expect(leitura).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(tentar);
    });

    it('o botão de avançar indisponível diz o motivo, mantém o foco e não avança', () => {
      const montagem = montarPagina();
      montagem.store.salvando.set(true);
      montagem.fixture.detectChanges();
      const avancar = botaoDeAvanco(montagem);
      avancar.focus();
      avancar.click();
      expect(avancar.getAttribute('aria-disabled')).toBe('true');
      expect(avancar.getAttribute('aria-describedby')).toBe(
        IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento,
      );
      expect(montagem.store.passoAtual()).toBe(0);
      expect(montagem.store.salvando()).toBe(true);
      expect(document.activeElement).toBe(avancar);
    });

    it('o foco volta ao rodapé quando o botão de avançar sai da tela por falta de resposta', async () => {
      const montagem = montarPagina();
      await montagem.fixture.whenStable();
      const avancar = botaoDeAvanco(montagem);
      avancar.focus();
      vi.spyOn(
        montagem.fixture.debugElement.injector.get(ConducaoDoWizard),
        'avancar',
      ).mockImplementation(() => gravarSemResposta(montagem));
      avancar.click();
      await vi.waitFor(() => expect(avancar.isConnected).toBe(false));
      await vi.waitFor(() => expect(document.activeElement).toBe(rodape(montagem)));
    });
  });

  describe('com a gravação sem resposta', () => {
    it('o motivo é o aviso visível, que ganha id, e o botão de repetir fica disponível', async () => {
      const montagem = montarPagina();
      await gravarSemResposta(montagem);
      const motivo = montagem.fixture.debugElement.injector.get(MotivoDaEdicaoDoProcesso);
      expect(motivo.idDoMotivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
      const aviso = elementoDoMotivo(montagem, motivo.idDoMotivo());
      expect(aviso?.textContent).toContain(
        'Não foi possível confirmar se a gravação foi registrada',
      );
      expect(botao(montagem, 'Repetir a gravação').hasAttribute('aria-disabled')).toBe(false);
    });
  });

  describe('com a leitura depois da gravação repetida pendente', () => {
    it('o motivo é o resultado da gravação, com texto', async () => {
      const montagem = montarPagina();
      await gravarSemResposta(montagem);
      botao(montagem, 'Repetir a gravação').click();
      await vi.waitFor(() => expect(montagem.store.releituraPendente()).toBe(true));
      await vi.waitFor(() => expect(montagem.store.salvando()).toBe(false));
      montagem.fixture.detectChanges();
      const motivo = montagem.fixture.debugElement.injector.get(MotivoDaEdicaoDoProcesso);
      expect(motivo.idDoMotivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.leituraPendente);
      expect(elementoDoMotivo(montagem, motivo.idDoMotivo())?.textContent?.trim()).not.toBe('');
    });
  });

  describe('com os identificadores do cronograma pendentes', () => {
    it('o motivo é o aviso do cronograma, que ganha id', () => {
      const montagem = montarPagina();
      const injetor = montagem.fixture.debugElement.injector;
      injetor.get(ReleituraDosIdentificadores).pendente.set('fases');
      montagem.fixture.detectChanges();
      const motivo = injetor.get(MotivoDaEdicaoDoProcesso);
      expect(motivo.idDoMotivo()).toBe(injetor.get(ReleituraDosIdentificadores).idDoAviso);
      const aviso = elementoDoMotivo(montagem, motivo.idDoMotivo());
      expect(aviso?.textContent).toContain('não conseguiu confirmar as bancas');
    });
  });

  it('vale a primeira razão ativa e nenhuma deixa a página com id repetido', async () => {
    const montagem = montarPagina();
    const injetor = montagem.fixture.debugElement.injector;
    const motivo = injetor.get(MotivoDaEdicaoDoProcesso);
    expect(motivo.idDoMotivo()).toBeNull();
    injetor.get(ReleituraDosIdentificadores).pendente.set('etapas');
    expect(motivo.idDoMotivo()).toBe(injetor.get(ReleituraDosIdentificadores).idDoAviso);
    montagem.store.releituraPendente.set(true);
    expect(motivo.idDoMotivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.leituraPendente);
    await gravarSemResposta(montagem);
    expect(motivo.idDoMotivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.gravacaoSemResposta);
    montagem.store.salvando.set(true);
    montagem.fixture.detectChanges();
    expect(motivo.idDoMotivo()).toBe(IDS_DO_MOTIVO_DA_EDICAO.acaoEmAndamento);
    expect(idsRepetidos(montagem)).toEqual([]);
  });

  it('toda razão que bloqueia a edição tem motivo com texto na página', async () => {
    const montagem = montarPagina();
    const motivo = montagem.fixture.debugElement.injector.get(MotivoDaEdicaoDoProcesso);
    await gravarSemResposta(montagem);
    const situacoes = [
      () => montagem.store.salvando.set(true),
      () => montagem.store.salvando.set(false),
      () => botao(montagem, 'Repetir a gravação').click(),
    ];
    for (const preparar of situacoes) {
      preparar();
      await vi.waitFor(() => expect(montagem.store.salvando()).toBe(preparar === situacoes[0]));
      montagem.fixture.detectChanges();
      expect(montagem.store.aceitaEdicao()).toBe(false);
      expect(elementoDoMotivo(montagem, motivo.idDoMotivo())?.textContent?.trim()).not.toBe('');
    }
  });
});
