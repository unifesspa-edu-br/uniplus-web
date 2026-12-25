import { computed, effect, inject, signal, untracked, type Signal } from '@angular/core';
import { FormControl, FormGroup, Validators, type ValidatorFn } from '@angular/forms';
import { SignedUploadClient } from '@uniplus/shared-core/http';
import type { AtoDaChamadaDoPedido, FaseDeChamadas } from '@uniplus/shared-data/ingresso';
import {
  ArquivosDaPublicacao,
  RotasDosDocumentosDaFase,
  TAMANHO_MAXIMO_DO_ASSINANTE_DO_ATO,
  TAMANHO_MAXIMO_DO_NUMERO_DO_ATO,
  corpoComumDoAto,
  type RotasDoEnvio,
} from '@uniplus/shared-data/envio-de-documentos';
import { DocumentosDaFaseAPublicarApi } from '@uniplus/shared-data/selecao';
import { recusaDoProblema } from '@uniplus/shared-ui/components';
import { TEXTO_DO_ENVIO_SEM_ACESSO } from './recusas-da-chamada';

export type CampoDoAto = 'dataDoAto' | 'assinante' | 'numero';

const AVISOS: Readonly<Record<CampoDoAto, string>> = {
  dataDoAto: 'Informe a data do ato.',
  assinante: `Informe quem assina, com até ${TAMANHO_MAXIMO_DO_ASSINANTE_DO_ATO} caracteres.`,
  numero: `O número tem até ${TAMANHO_MAXIMO_DO_NUMERO_DO_ATO} caracteres.`,
};

const texto = (...validadores: ValidatorFn[]) =>
  new FormControl('', { nonNullable: true, validators: validadores });

function novoFormulario() {
  return new FormGroup({
    dataDoAto: texto(Validators.required),
    assinante: texto(
      Validators.required,
      Validators.pattern(/\S/),
      Validators.maxLength(TAMANHO_MAXIMO_DO_ASSINANTE_DO_ATO),
    ),
    numero: texto(Validators.maxLength(TAMANHO_MAXIMO_DO_NUMERO_DO_ATO)),
  });
}

/** Os dados e os arquivos do ato de convocação que sai com a chamada. */
export class AtoDaChamada {
  readonly formulario = novoFormulario();
  /** Com o pedido enviado e sem resposta, os arquivos que ele leva não mudam. */
  readonly travado = signal(false);
  readonly arquivos: ArquivosDaPublicacao;
  private readonly tentou = signal(false);
  /** O que falta nos arquivos, dito só depois de a pessoa tentar publicar. */
  readonly impedimentos = computed(() => (this.tentou() ? this.arquivos.impedimentos() : []));

  constructor(rotas: () => RotasDoEnvio | null, upload: SignedUploadClient) {
    this.arquivos = new ArquivosDaPublicacao({
      rotas,
      upload,
      travada: () => this.travado(),
      explicar: (problema) =>
        problema.status === 404 ? TEXTO_DO_ENVIO_SEM_ACESSO : recusaDoProblema(problema).mensagem,
      recusaDaRemocao: recusaDoProblema,
      aoEditar: () => undefined,
    });
  }

  erroDoCampo(campo: CampoDoAto): string {
    return this.tentou() && this.formulario.controls[campo].invalid ? AVISOS[campo] : '';
  }

  /** O ato do pedido; nulo enquanto faltar campo ou arquivo. */
  conferir(): AtoDaChamadaDoPedido | null {
    this.tentou.set(true);
    const [principal] = this.arquivos.principal.confirmados();
    const incompleto = this.formulario.invalid || this.arquivos.impedimentos().length > 0;
    if (incompleto || !principal) return null;
    const { documentoAPublicarId } = principal;
    const anexos = this.arquivos.anexos.confirmados();
    return corpoComumDoAto(this.formulario.getRawValue(), documentoAPublicarId, anexos);
  }

  limpar(): void {
    this.arquivos.descartar();
    this.formulario.reset();
    this.tentou.set(false);
  }
}

/** O que foi informado vale para uma fase: passando a outra, sai. */
function limparAoMudarDeFase(chave: Signal<string>, ato: AtoDaChamada): void {
  let anterior = '';
  effect(() => {
    const atual = chave();
    if (atual === '') return;
    if (anterior !== '' && atual !== anterior) untracked(() => ato.limpar());
    anterior = atual;
  });
}

/** Chamar em contexto de injeção. */
export function criarAtoDaChamada(fase: Signal<FaseDeChamadas | undefined>): AtoDaChamada {
  const api = inject(DocumentosDaFaseAPublicarApi);
  const chave = computed(() => {
    const atual = fase();
    return atual ? `${atual.processoSeletivoId}|${atual.faseId}` : '';
  });
  const rotas = computed(() => {
    const [processoId, faseId] = chave().split('|');
    return faseId ? new RotasDosDocumentosDaFase(api, { processoId, faseId }) : null;
  });
  const ato = new AtoDaChamada(rotas, inject(SignedUploadClient));
  limparAoMudarDeFase(chave, ato);
  return ato;
}
