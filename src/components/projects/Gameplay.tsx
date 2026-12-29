import { useEffect, useRef, useState } from 'react';
import { LuCirclePlay, LuX } from 'react-icons/lu';
import type { Project } from 'data/projects';

/** The clip opens out of its button and goes back into it. */
export default function Gameplay({
  title,
  clip,
  active,
}: {
  title: string;
  clip: NonNullable<Project['clip']>;
  active: boolean;
}) {
  const [open, setOpen] = useState(false);
  const movie = useRef<HTMLDialogElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!active) movie.current?.close();
  }, [active]);

  function show() {
    const box = button.current!.getBoundingClientRect();
    const dialog = movie.current!;
    dialog.style.setProperty(
      '--from-x',
      `${box.left + box.width / 2 - window.innerWidth / 2}px`
    );
    dialog.style.setProperty(
      '--from-y',
      `${box.top + box.height / 2 - window.innerHeight / 2}px`
    );
    setOpen(true);
    dialog.showModal();
  }
  return (
    <>
      <button className="watch" ref={button} onClick={show}>
        <LuCirclePlay aria-hidden /> Watch gameplay
      </button>
      <dialog
        ref={movie}
        className="gameplay"
        aria-label={title + ' gameplay'}
        onClose={() => setOpen(false)}
        onClick={(e) => {
          if (e.target === e.currentTarget) movie.current?.close();
        }}
      >
        <button
          aria-label="Close gameplay"
          onClick={() => movie.current?.close()}
        >
          <LuX aria-hidden />
        </button>
        {/* The poster keeps the shape and the picture while the clip loads and while the window closes. */}
        <div
          className="gameplay-frame"
          style={
            {
              aspectRatio: `${clip.width} / ${clip.height}`,
              '--ratio': clip.width / clip.height,
            } as React.CSSProperties
          }
        >
          <img src={clip.poster} alt="" loading="lazy" />
          {active && open && (
            <video
              controls
              playsInline
              autoPlay
              muted
              poster={clip.poster}
              src={clip.src}
              aria-label={title + ' gameplay video'}
            />
          )}
        </div>
      </dialog>
    </>
  );
}
