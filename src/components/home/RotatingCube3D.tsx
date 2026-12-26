import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';

const CUBE_FACES = [
  { label: 'Schemes', className: 'ss-cube-face-front' },
  { label: 'Scholarships', className: 'ss-cube-face-back' },
  { label: 'Internships', className: 'ss-cube-face-right' },
  { label: 'Apprentice', className: 'ss-cube-face-left' },
  { label: 'Verified', className: 'ss-cube-face-top' },
  { label: 'Free', className: 'ss-cube-face-bottom' },
] as const;

export default function RotatingCube3D() {
  const [dragging, setDragging] = useState(false);
  const [manualRotation, setManualRotation] = useState<{
    x: number;
    y: number;
  } | null>(null);
  const dragOriginRef = useRef<{
    clientX: number;
    clientY: number;
    baseX: number;
    baseY: number;
  } | null>(null);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    const current = manualRotation ?? { x: -16, y: 24 };
    dragOriginRef.current = {
      clientX: event.clientX,
      clientY: event.clientY,
      baseX: current.x,
      baseY: current.y,
    };
    setDragging(true);
    setManualRotation(current);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging || !dragOriginRef.current) return;
    const dx = event.clientX - dragOriginRef.current.clientX;
    const dy = event.clientY - dragOriginRef.current.clientY;
    setManualRotation({
      x: Math.max(-55, Math.min(55, dragOriginRef.current.baseX - dy * 0.6)),
      y: dragOriginRef.current.baseY + dx * 0.75,
    });
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    setDragging(false);
    dragOriginRef.current = null;
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const current = manualRotation ?? { x: -16, y: 24 };
    if (event.key === 'ArrowRight') {
      event.preventDefault();
      setManualRotation({ ...current, y: current.y + 45 });
    } else if (event.key === 'ArrowLeft') {
      event.preventDefault();
      setManualRotation({ ...current, y: current.y - 45 });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setManualRotation({ ...current, x: Math.min(55, current.x + 25) });
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      setManualRotation({ ...current, x: Math.max(-55, current.x - 25) });
    } else if (event.key === 'Escape' || event.key === 'r') {
      setManualRotation(null);
    }
  };

  return (
    <div
      className="flex flex-col items-center gap-1.5 shrink-0"
      title="Drag or use arrow keys to rotate the SchemeSaathi tracks cube"
    >
      <div
        role="img"
        tabIndex={0}
        aria-label="Interactive 3D cube showing Schemes, Scholarships, Internships, Apprentice, Verified, and Free. Drag or press arrow keys to rotate."
        data-dragging={dragging ? 'true' : 'false'}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onKeyDown={handleKeyDown}
        className="ss-cube-scene cursor-grab active:cursor-grabbing rounded-[14px] p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#198754]"
      >
        <div
          className="ss-cube"
          style={
            manualRotation
              ? {
                  animation: 'none',
                  transform: `rotateX(${manualRotation.x}deg) rotateY(${manualRotation.y}deg)`,
                  transition: dragging ? 'none' : 'transform 0.25s ease-out',
                }
              : undefined
          }
        >
          {CUBE_FACES.map((face) => (
            <div
              key={face.label}
              className={`ss-cube-face ${face.className}`}
            >
              {face.label}
            </div>
          ))}
        </div>
      </div>
      <span className="text-[11px] font-medium text-[#355E4B] dark:text-[#75B9B3]/80">
        {manualRotation ? (
          <button
            type="button"
            onClick={() => setManualRotation(null)}
            className="underline decoration-[#198754] underline-offset-2 hover:text-[#123B2A] dark:hover:text-white cursor-pointer"
          >
            Auto-spin
          </button>
        ) : (
          'Drag cube'
        )}
      </span>
    </div>
  );
}
