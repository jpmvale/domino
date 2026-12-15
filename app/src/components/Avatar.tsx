import type { CSSProperties } from 'react';
import type { Avatar as AvatarProto } from '@domino/protocol';

/**
 * Cor E emoji, sempre os dois: a cor sozinha não identifica ninguém.
 *
 * O desenho mora em `.avatar` (`estilos.css` §11); aqui só entram o tamanho e
 * a cor, por variável. `anel` acende um contorno em volta — a vez, o
 * selecionado — na cor do acento ou na que for passada.
 */
export function Avatar({
  avatar, tamanho = 34, anel = false, className,
}: {
  avatar: AvatarProto | { emoji: string; color: string };
  tamanho?: number;
  /** `true` usa o lilás; uma cor CSS (`var(--avatar-sky)`) usa ela. */
  anel?: boolean | string;
  className?: string;
}) {
  const estilo = {
    '--av-tam': `${tamanho}px`,
    '--av-cor': `var(--avatar-${avatar.color})`,
    ...(typeof anel === 'string' ? { '--av-anel': anel } : null),
  } as CSSProperties;
  return (
    <span
      aria-hidden
      className={['avatar', anel && 'avatar--anel', className].filter(Boolean).join(' ')}
      style={estilo}
    >
      {avatar.emoji}
    </span>
  );
}
