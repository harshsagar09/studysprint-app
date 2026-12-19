import type { ReactNode } from 'react';

interface FormattedTextProps {
  text: string;
}

function renderInlineBold(line: string, keyPrefix: string): ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-${idx}`} className="font-bold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={`${keyPrefix}-${idx}`}>{part}</span>;
  });
}

export function FormattedText({ text }: FormattedTextProps) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];

  const flushBullets = (suffix: string) => {
    if (bullets.length === 0) return;
    blocks.push(
      <ul key={`ul-${suffix}`} className="list-disc pl-4 my-1.5 grid gap-1">
        {bullets.map((b, i) => (
          <li key={`li-${suffix}-${i}`}>{renderInlineBold(b, `li-${suffix}-${i}`)}</li>
        ))}
      </ul>,
    );
    bullets = [];
  };

  lines.forEach((rawLine, i) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushBullets(String(i));
      return;
    }
    if (/^[*-]\s+/.test(trimmed)) {
      bullets.push(trimmed.replace(/^[*-]\s+/, ''));
      return;
    }
    flushBullets(String(i));
    blocks.push(
      <p key={`p-${i}`} className={i > 0 ? 'mt-1.5' : ''}>
        {renderInlineBold(trimmed, `p-${i}`)}
      </p>,
    );
  });

  flushBullets('end');
  return <div>{blocks}</div>;
}
