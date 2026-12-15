import { useEffect, useRef } from 'react';
import type { EstadoConexao } from '../net/socket';
import { IconeCasa, IconePessoaFora, IconeRecarregar, IconeSemConexao, IconeCopiar } from './Icones';

/**
 * Faixa discreta enquanto reconecta: a mesa continua visível embaixo.
 *
 * É uma pílula no alto, da família dos avisos, e mora com eles em
 * `.flutuantes` (ver `App`) — por cima da tela, sem empurrar o conteúdo.
 */
export function FaixaConexao({ estado }: { estado: EstadoConexao }) {
  if (estado !== 'RECONECTANDO' && estado !== 'CONECTANDO') return null;
  const caiu = estado === 'RECONECTANDO';
  return (
    <div className="faixa-conexao" role="status">
      {caiu ? <IconeSemConexao tamanho={16} /> : <span className="girando girando--pequeno girando--herda" aria-hidden />}
      <span>{caiu ? 'Conexão caiu. Reconectando…' : 'Conectando…'}</span>
      {caiu && <span className="girando girando--pequeno girando--herda" aria-hidden />}
    </div>
  );
}

const BLOQUEIOS = {
  SESSAO_ASSUMIDA: {
    Icone: IconeCopiar,
    tom: 'alerta',
    titulo: 'Você abriu esta mesa em outra aba.',
    detalhe: 'Só dá para jogar em uma de cada vez.',
    acao: 'Jogar aqui',
  },
  ENCERRADA: {
    Icone: IconePessoaFora,
    tom: 'perigo',
    titulo: 'Você não está mais nesta mesa.',
    detalhe: null,
    acao: null,
  },
  DESATUALIZADO: {
    Icone: IconeRecarregar,
    tom: 'acento',
    titulo: 'Saiu uma versão nova do jogo.',
    detalhe: 'Recarregue para continuar jogando.',
    acao: 'Recarregar',
  },
} as const;

/** Bloqueia a tela quando não adianta insistir. Sempre com uma saída. */
export function BloqueioConexao({
  estado, aoJogarAqui, aoVoltar,
}: { estado: EstadoConexao; aoJogarAqui: () => void; aoVoltar: () => void }) {
  const dialogo = useRef<HTMLDivElement>(null);
  const bloqueado = estado === 'SESSAO_ASSUMIDA' || estado === 'ENCERRADA' || estado === 'DESATUALIZADO';

  // O foco vem para o diálogo: o que estava focado ficou embaixo do bloqueio.
  useEffect(() => {
    if (bloqueado) dialogo.current?.focus({ preventScroll: true });
  }, [bloqueado]);

  if (!bloqueado) return null;
  const { Icone, tom, titulo, detalhe, acao } = BLOQUEIOS[estado];
  return (
    <div className="gaveta-fundo gaveta-fundo--centro gaveta-fundo--bloqueio">
      <div ref={dialogo} className="dialogo" role="alertdialog" aria-modal="true" aria-label={titulo} tabIndex={-1}>
        <span className={`emblema emblema--${tom}`}><Icone tamanho={24} /></span>
        <p className="t-subtitulo">{titulo}</p>
        {detalhe && <p className="fraco">{detalhe}</p>}
        <div className="dialogo-acoes">
          {acao && (
            <button onClick={estado === 'DESATUALIZADO' ? () => location.reload() : aoJogarAqui}>
              {estado === 'DESATUALIZADO' && <IconeRecarregar tamanho={18} />}
              {acao}
            </button>
          )}
          <button className={acao ? 'fantasma' : undefined} onClick={aoVoltar}>
            {!acao && <IconeCasa tamanho={18} />}
            Voltar ao início
          </button>
        </div>
      </div>
    </div>
  );
}
