import { HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, describe, expect, it } from 'vitest';

import { BANCA_COM_SUPLENTES, ROTA_DA_BANCA_DA_FASE, composicao } from './bancas.testing';
import {
  EMISSOR,
  LOCAL_DA_FASE,
  assentar,
  clicar,
  escolher,
  escrever,
  provedoresDosDialogos,
  recusar,
  textoDe,
} from './dialogos.testing';
import type { DadosDaSubstituicao } from './pedidos-da-composicao';
import { PESSOA_ESCOLHIVEL, portariasDaAnaliseDeTeste } from './portaria/portaria.testing';
import { RegistrarSubstituicaoDialogComponent } from './registrar-substituicao-dialog.component';

const ROTA = `${ROTA_DA_BANCA_DA_FASE}/substituicoes`;

const COMPOSICAO = composicao(BANCA_COM_SUPLENTES);

describe('RegistrarSubstituicaoDialogComponent', () => {
  let fixture: ComponentFixture<RegistrarSubstituicaoDialogComponent>;
  let http: HttpTestingController;
  let atualizacoes = 0;

  async function montar(dadosIniciais: Partial<DadosDaSubstituicao> = {}): Promise<void> {
    atualizacoes = 0;
    TestBed.configureTestingModule({
      providers: provedoresDosDialogos(EMISSOR, [portariasDaAnaliseDeTeste]),
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(RegistrarSubstituicaoDialogComponent);
    fixture.componentRef.setInput('local', LOCAL_DA_FASE);
    fixture.componentRef.setInput('composicao', COMPOSICAO);
    fixture.componentRef.setInput('analiseId', 'a1');
    fixture.componentRef.setInput('dadosIniciais', dadosIniciais);
    fixture.componentInstance.atualizar.subscribe(() => atualizacoes++);
    fixture.componentInstance.aberto.set(true);
    fixture.detectChanges();
    await assentar(fixture);
  }

  async function preencher(): Promise<void> {
    await escolher(fixture, 'Quem será substituído', 'marlene');
    await escolher(fixture, 'Quem substitui', 'diogo');
    await escrever(fixture, 'Início da substituição', '2027-03-01T08:00');
    await escrever(fixture, 'Fim da substituição', '2027-03-15T18:00');
    await escrever(fixture, 'Motivo', ' Licença médica ');
  }

  afterEach(() => http.verify());

  const campos = () =>
    Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLSelectElement>('select'),
      (campo) => campo.value,
    );
  const AVISO_DO_VICE = 'Depois deste registro, registre também quem ocupa o lugar do vice.';

  it('explica a substituição e oferece os titulares, com função e titularidade', async () => {
    await montar();

    expect(textoDe(fixture)).toContain(
      'A presidência é substituída pelo vice; os demais titulares, por suplente.',
    );
    expect(textoDe(fixture)).toContain('Renato Teste (Integrante, Titular)');
    expect(textoDe(fixture)).toContain('Escolha primeiro quem será substituído.');
    expect(textoDe(fixture)).not.toContain(AVISO_DO_VICE);
  });

  it('abre com os dados iniciais e o motivo em branco', async () => {
    await montar({ substituida: 'diogo', inicio: '2027-02-08T08:00', fim: '2027-02-10T18:00' });

    const raiz = fixture.nativeElement as HTMLElement;
    expect(campos()).toEqual(['diogo', '']);
    expect(
      Array.from(
        raiz.querySelectorAll<HTMLInputElement>('input:not([type="checkbox"])'),
        (campo) => campo.value,
      ),
    ).toEqual(['2027-02-08T08:00', '2027-02-10T18:00']);
    expect(raiz.querySelector('textarea')?.value).toBe('');
    expect(textoDe(fixture)).toContain('Isabella Teste (Integrante, Suplente)');
  });

  it('lembra o lugar do vice só com a presidência escolhida', async () => {
    await montar({ substituida: 'marlene' });
    expect(textoDe(fixture)).toContain(AVISO_DO_VICE);

    await escolher(fixture, 'Quem será substituído', 'renato');

    expect(textoDe(fixture)).not.toContain(AVISO_DO_VICE);
  });

  it('limpa quem substitui quando deixa de servir e mantém quando ainda serve', async () => {
    await montar({ substituida: 'renato' });
    await escolher(fixture, 'Quem substitui', 'isabella');

    await escolher(fixture, 'Quem será substituído', 'diogo');
    expect(campos()).toEqual(['diogo', 'isabella']);

    await escolher(fixture, 'Quem será substituído', 'marlene');
    expect(campos()).toEqual(['marlene', '']);
  });

  it('registra um integrante substituído por suplente', async () => {
    await montar({ substituida: 'renato' });
    await escolher(fixture, 'Quem substitui', 'isabella');
    await escrever(fixture, 'Início da substituição', '2027-02-08T08:00');
    await escrever(fixture, 'Fim da substituição', '2027-02-10T18:00');
    await escrever(fixture, 'Motivo', 'Férias');

    await clicar(fixture, 'Registrar substituição');
    const req = http.expectOne(ROTA);
    req.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);

    expect(req.request.body).toMatchObject({
      designacaoSubstituidaId: 'renato',
      designacaoSubstitutaId: 'isabella',
    });
  });

  it('registra a substituição com o período no fuso institucional e a chave de idempotência', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Registrar substituição');
    const req = http.expectOne(ROTA);
    req.flush('01960000-0000-7000-0000-0000000000e1', { status: 201, statusText: 'Created' });
    await assentar(fixture);

    expect(req.request.headers.get('Idempotency-Key')).toBeTruthy();
    expect(req.request.body).toEqual({
      designacaoSubstituidaId: 'marlene',
      designacaoSubstitutaId: 'diogo',
      inicio: '2027-03-01T08:00:00-03:00',
      fim: '2027-03-15T18:00:00-03:00',
      motivo: 'Licença médica',
    });
    expect(fixture.componentInstance.aberto()).toBe(false);
    expect(atualizacoes).toBe(1);
  });

  it('não envia com campo vazio e diz o que falta junto de cada campo', async () => {
    await montar();

    await clicar(fixture, 'Registrar substituição');

    http.expectNone(ROTA);
    expect(textoDe(fixture)).toContain('Escolha quem será substituído.');
    expect(textoDe(fixture)).toContain('Informe o motivo da substituição.');
  });

  it('mostra todas as recusas juntas, na ordem da API', async () => {
    await montar();
    await preencher();

    await clicar(fixture, 'Registrar substituição');
    recusar(http.expectOne(ROTA), 422, [
      'uniplus.selecao.banca.substituida_nao_e_titular',
      'uniplus.selecao.banca.substituta_nao_e_vice',
      'uniplus.selecao.banca.periodo_sobreposto',
    ]);
    await assentar(fixture);

    const avisos = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll(
        '[data-recusa-geral] .field__error > span:first-child',
      ),
      (item) => item.textContent?.trim(),
    );
    expect(avisos).toEqual([
      'Só se substitui titular com designação confirmada. Escolha outra pessoa.',
      'A presidência só é substituída pelo vice com designação confirmada.',
      'Uma das duas pessoas já consta em outra substituição nesse período. Confira as substituições registradas e ajuste as datas.',
    ]);
    expect(fixture.componentInstance.aberto()).toBe(true);
    expect(atualizacoes).toBe(1);
  });

  async function marcarPortaria(): Promise<void> {
    const raiz = fixture.nativeElement as HTMLElement;
    raiz.querySelector<HTMLInputElement>('input[type="checkbox"]')?.click();
    await assentar(fixture);
  }

  async function escolherNaPortaria(): Promise<void> {
    await montar({ substituida: 'renato' });
    await marcarPortaria();
    await escolher(fixture, 'Pessoa', PESSOA_ESCOLHIVEL.id);
    await escrever(fixture, 'Início da substituição', '2027-02-08T08:00');
    await escrever(fixture, 'Fim da substituição', '2027-02-10T18:00');
    await escrever(fixture, 'Motivo', 'Férias');
  }

  it('registra quem só consta na portaria com designação substituta nula', async () => {
    await escolherNaPortaria();

    await clicar(fixture, 'Registrar substituição');
    const req = http.expectOne(ROTA);
    req.flush('id', { status: 201, statusText: 'Created' });
    await assentar(fixture);

    expect(req.request.body).toEqual({
      designacaoSubstituidaId: 'renato',
      designacaoSubstitutaId: null,
      pessoaDaPortariaId: PESSOA_ESCOLHIVEL.id,
      inicio: '2027-02-08T08:00:00-03:00',
      fim: '2027-02-10T18:00:00-03:00',
      motivo: 'Férias',
    });
  });

  it('restaura a escolha na portaria e repete o mesmo pedido após reabrir', async () => {
    await escolherNaPortaria();
    await clicar(fixture, 'Registrar substituição');
    const primeiro = http.expectOne(ROTA);
    recusar(primeiro, 503);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(false);
    await assentar(fixture);
    fixture.componentInstance.aberto.set(true);
    await assentar(fixture);

    expect(textoDe(fixture)).toContain('Renato Teste');
    expect(textoDe(fixture)).toContain('Fernanda Teste');
    await clicar(fixture, 'Repetir envio');
    const repetido = http.expectOne(ROTA);
    expect(repetido.request.body).toEqual(primeiro.request.body);
    repetido.flush('id', { status: 201, statusText: 'Created' });
  });

  it('não envia sem a pessoa da portaria', async () => {
    await montar({ substituida: 'renato' });
    await marcarPortaria();

    await clicar(fixture, 'Registrar substituição');

    http.expectNone(ROTA);
    expect(textoDe(fixture)).toContain('Escolha quem substitui.');
  });

  it('não oferece a portaria para a presidência e desfaz a marcação', async () => {
    await montar({ substituida: 'renato' });
    await marcarPortaria();

    await escolher(fixture, 'Quem será substituído', 'marlene');

    const raiz = fixture.nativeElement as HTMLElement;
    expect(raiz.querySelector('input[type="checkbox"]')).toBeNull();
    expect(raiz.querySelector('sel-escolha-da-pessoa')).toBeNull();
    expect(textoDe(fixture)).toContain('Quem substitui');
  });
});
