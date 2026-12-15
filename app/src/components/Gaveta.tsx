import { useCallback, useEffect, useRef, useState, type PointerEvent as EventoDePonteiro, type ReactNode } from 'react';
import { IconeFechar } from './Icones';

/** Quanto dura a saída. Casa com `.gaveta-fundo--saindo` em `estilos.css`. */
const SAIDA_MS = 150;

const FOCAVEIS = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Trava a rolagem da página enquanto houver gaveta aberta. Contador, e não um
 * booleano: o menu fecha e as regras abrem no mesmo instante, e a segunda não
 * pode herdar a página destravada pela primeira.
 */
let abertas = 0;
function travarRolagem(): () => void {
  const corpo = document.body;
  if (abertas++ === 0) {
    // Sem a barra de rolagem a página alarga e tudo pula para o lado; o
    // recuo guarda o lugar dela.
    const barra = window.innerWidth - document.documentElement.clientWidth;
    corpo.style.overflow = 'hidden';
    if (barra > 0) corpo.style.paddingRight = `${barra}px`;
  }
  return () => {
    if (--abertas > 0) return;
    corpo.style.overflow = '';
    corpo.style.paddingRight = '';
  };
}

const semMovimento = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** No celular a gaveta é folha presa embaixo; a partir de 700 px, modal. */
const ehFolha = () => !window.matchMedia('(min-width: 700px)').matches;

/**
 * Folha que sobe de baixo no celular e vira modal no desktop.
 *
 * Fecha por Esc, pelo botão, por toque fora e — na folha — arrastando a
 * cabeça para baixo. Enquanto aberta, a página atrás não rola e o Tab não sai
 * daqui; ao fechar, o foco volta para quem abriu.
 */
export function Gaveta({
  titulo, aoFechar, children, rodape, larga = false, alta = false, className,
}: {
  titulo: string;
  aoFechar: () => void;
  children: ReactNode;
  /** Fica preso embaixo, fora da rolagem: a ação principal da gaveta. */
  rodape?: ReactNode;
  /** Modal mais largo no desktop (680 px em vez de 520). */
  larga?: boolean;
  /** Ocupa a altura toda de uma vez, e o conteúdo pode preenchê-la (o chat). */
  alta?: boolean;
  className?: string;
}) {
  const folha = useRef<HTMLDivElement>(null);
  const [saindo, setSaindo] = useState(false);
  // `aoFechar` costuma ser uma função nova a cada render de quem chama; a
  // referência evita religar os ouvintes (e refazer o foco) toda vez.
  const fecharDeFora = useRef(aoFechar);
  fecharDeFora.current = aoFechar;
  // Esc duas vezes, ou Esc durante a saída, não pode fechar duas vezes: há
  // quem alterne estado no `aoFechar`.
  const jaFechou = useRef(false);
  const relogio = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fechar = useCallback((arrastada = false) => {
    if (jaFechou.current) return;
    jaFechou.current = true;
    if (semMovimento()) { fecharDeFora.current(); return; }
    const el = folha.current;
    if (arrastada && el) {
      // A folha já está no meio do caminho, debaixo do dedo: termina de
      // descer dali, em vez de voltar ao topo para tocar a animação de saída.
      el.style.animation = 'none';
      el.style.transition = `transform ${SAIDA_MS}ms ease-in`;
      el.style.transform = 'translateY(100%)';
    }
    setSaindo(true);
    relogio.current = setTimeout(() => fecharDeFora.current(), SAIDA_MS);
  }, []);

  useEffect(() => () => { if (relogio.current) clearTimeout(relogio.current); }, []);

  useEffect(() => travarRolagem(), []);

  // O foco entra na folha (e não no primeiro campo: no celular isso subiria o
  // teclado por cima do que a pessoa veio ler) e volta para quem abriu.
  useEffect(() => {
    const antes = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    folha.current?.focus({ preventScroll: true });
    return () => { if (antes?.isConnected) antes.focus({ preventScroll: true }); };
  }, []);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { fechar(); return; }
      if (e.key !== 'Tab') return;
      const el = folha.current;
      if (!el) return;
      const focaveis = [...el.querySelectorAll<HTMLElement>(FOCAVEIS)].filter((f) => f.offsetParent !== null);
      const primeiro = focaveis[0];
      const ultimo = focaveis.at(-1);
      const ativo = document.activeElement;
      if (!primeiro || !ultimo) { e.preventDefault(); return; }
      if (!el.contains(ativo) || ativo === el) {
        e.preventDefault();
        (e.shiftKey ? ultimo : primeiro).focus();
      } else if (e.shiftKey && ativo === primeiro) {
        e.preventDefault();
        ultimo.focus();
      } else if (!e.shiftKey && ativo === ultimo) {
        e.preventDefault();
        primeiro.focus();
      }
    };
    document.addEventListener('keydown', tecla);
    return () => document.removeEventListener('keydown', tecla);
  }, [fechar]);

  // Toque fora fecha — mas só se o toque COMEÇOU fora. Selecionar um texto e
  // soltar o mouse no fundo também dispara `click` nele.
  const apertouNoFundo = useRef(false);

  // Arrastar a cabeça para baixo. Só toque e caneta, só na folha de baixo.
  const arrasto = useRef<{ id: number; y0: number; t0: number; ativo: boolean } | null>(null);
  const aoApertar = (e: EventoDePonteiro<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' || !ehFolha()) return;
    if ((e.target as Element).closest('button, a, input')) return;
    arrasto.current = { id: e.pointerId, y0: e.clientY, t0: e.timeStamp, ativo: false };
  };
  const aoMover = (e: EventoDePonteiro<HTMLDivElement>) => {
    const a = arrasto.current;
    const el = folha.current;
    if (!a || a.id !== e.pointerId || !el) return;
    const dy = Math.max(0, e.clientY - a.y0);
    if (!a.ativo) {
      if (dy < 6) return;
      a.ativo = true;
      try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* ponteiro já solto */ }
      el.style.transition = 'none';
    }
    el.style.transform = `translateY(${dy}px)`;
  };
  const aoSoltar = (e: EventoDePonteiro<HTMLDivElement>) => {
    const a = arrasto.current;
    const el = folha.current;
    arrasto.current = null;
    if (!a?.ativo || !el) return;
    const dy = Math.max(0, e.clientY - a.y0);
    const velocidade = dy / Math.max(1, e.timeStamp - a.t0);
    // Passou de um terço de palmo, ou foi um peteleco para baixo: fecha.
    if (e.type !== 'pointercancel' && (dy > 96 || (dy > 24 && velocidade > 0.5))) { fechar(true); return; }
    el.style.transition = 'transform var(--dur-media) var(--curva-sai)';
    el.style.transform = '';
  };

  return (
    <div
      className={`gaveta-fundo${saindo ? ' gaveta-fundo--saindo' : ''}`}
      onPointerDown={(e) => { apertouNoFundo.current = e.target === e.currentTarget; }}
      onClick={(e) => { if (e.target === e.currentTarget && apertouNoFundo.current) fechar(); }}
    >
      <div
        ref={folha}
        className={['gaveta', larga && 'gaveta--larga', alta && 'gaveta--alta', className].filter(Boolean).join(' ')}
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        tabIndex={-1}
      >
        <div
          className="gaveta-puxador"
          onPointerDown={aoApertar}
          onPointerMove={aoMover}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
        >
          <div className="gaveta-alca" aria-hidden />
          <div className="gaveta-cabeca">
            <h2 className="gaveta-titulo truncar">{titulo}</h2>
            <button type="button" className="sutil botao-icone" onClick={() => fechar()} aria-label="Fechar">
              <IconeFechar />
            </button>
          </div>
        </div>
        <div className="gaveta-corpo">{children}</div>
        {rodape && <div className="gaveta-rodape">{rodape}</div>}
      </div>
    </div>
  );
}
