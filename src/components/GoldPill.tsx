import { useEffect, useRef, useState } from 'react';
import { Coins } from 'lucide-react';

interface GoldPillProps {
  gold: number;
  glass?: boolean;
  onClick?: () => void;
  ariaLabel?: string;
}

export const GoldPill = ({ gold, glass = false, onClick, ariaLabel }: GoldPillProps) => {
  const prevGoldRef = useRef(gold);
  const [pulse, setPulse] = useState<'up' | 'down' | null>(null);
  const [delta, setDelta] = useState<number | null>(null);

  useEffect(() => {
    const prev = prevGoldRef.current;
    if (gold === prev) return;
    const diff = gold - prev;
    prevGoldRef.current = gold;
    setPulse(diff > 0 ? 'up' : 'down');
    setDelta(diff);
    const timer = window.setTimeout(() => {
      setPulse(null);
      setDelta(null);
    }, 380);
    return () => window.clearTimeout(timer);
  }, [gold]);

  const className = `gold-pill${glass ? ' glass' : ''}${pulse ? ` pop-${pulse}` : ''}`;
  const content = (
    <>
      <Coins size={16} className="gold-icon" />
      <span>{gold.toLocaleString()}냥</span>
      {delta !== null && (
        <span className={`gold-delta-float ${delta > 0 ? 'up' : 'down'}`} aria-hidden="true">
          {delta > 0 ? `+${delta.toLocaleString()}` : delta.toLocaleString()}
        </span>
      )}
    </>
  );

  if (onClick) {
    return (
      <button type="button" className={className} onClick={onClick} aria-label={ariaLabel}>
        {content}
      </button>
    );
  }

  return <div className={className}>{content}</div>;
};
