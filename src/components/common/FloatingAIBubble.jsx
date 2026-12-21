import React, { useEffect, useRef, useState } from 'react';
import { Bot } from 'lucide-react';

const SIZE = 58;

export default function FloatingAIBubble({ onPress }) {
  const [position, setPosition] = useState(() => ({
    x: Math.max(12, window.innerWidth - SIZE - 16),
    y: Math.max(60, window.innerHeight - SIZE - 120),
  }));
  const [dragging, setDragging] = useState(false);
  const pointerStart = useRef(null);
  const moved = useRef(false);

  useEffect(() => {
    const handleResize = () => setPosition((current) => ({
      x: Math.min(current.x, window.innerWidth - SIZE - 12),
      y: Math.min(current.y, window.innerHeight - SIZE - 80),
    }));
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handlePointerDown = (event) => {
    pointerStart.current = { x: event.clientX - position.x, y: event.clientY - position.y };
    moved.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handlePointerMove = (event) => {
    if (!pointerStart.current) return;
    const x = event.clientX - pointerStart.current.x;
    const y = event.clientY - pointerStart.current.y;
    if (Math.abs(x - position.x) + Math.abs(y - position.y) > 4) {
      moved.current = true;
      setDragging(true);
    }
    if (moved.current) {
      setPosition({
        x: Math.max(12, Math.min(x, window.innerWidth - SIZE - 12)),
        y: Math.max(60, Math.min(y, window.innerHeight - SIZE - 80)),
      });
    }
  };

  const handlePointerUp = (event) => {
    if (pointerStart.current && moved.current) {
      setPosition((current) => ({
        x: current.x < window.innerWidth / 2 ? 12 : window.innerWidth - SIZE - 12,
        y: current.y,
      }));
    }
    if (!moved.current) onPress?.();
    pointerStart.current = null;
    setDragging(false);
    event.currentTarget.releasePointerCapture?.(event.pointerId);
  };

  return (
    <button
      type="button"
      aria-label="Abrir asistente IA"
      className={`web-ai-bubble ${dragging ? 'is-dragging' : ''}`}
      style={{ left: position.x, top: position.y }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => { pointerStart.current = null; setDragging(false); }}
    >
      <Bot size={27} color="#fff" />
      <span className="web-ai-online"><i /></span>
      <span className="web-ai-tag">IA</span>
    </button>
  );
}
