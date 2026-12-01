import { useEffect, useRef, useState, type Ref } from "react";
import {
  Box,
  Camera,
  ChevronLeft,
  ChevronRight,
  Maximize,
  PenTool,
  Play,
  RotateCw,
  Ruler,
  Video,
  X,
} from "lucide-react";

import projectsContent from "@/content/projects-page.json";
import type { GalleryItem } from "@/content/projects";
import { formatTemplate } from "@/lib/format-template";
import { cn } from "@/lib/utils";

const kindIcon = { photo: Camera, cad: Box, drawing: PenTool, test: Ruler, video: Video } as const;
const controlsIdleMs = 3000;

function FlipCue({
  desktop,
  mobile,
  label,
  flipped,
  active,
  hidden = false,
  raised = false,
  buttonRef,
  onClick,
}: {
  desktop: string;
  mobile: string;
  label: string;
  flipped: boolean;
  active: boolean;
  hidden?: boolean;
  raised?: boolean;
  buttonRef: Ref<HTMLButtonElement>;
  onClick: () => void;
}) {
  return (
    <button
      ref={active ? buttonRef : undefined}
      type="button"
      className={cn(
        "absolute bottom-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-sm border bg-card/90 px-2 py-1 text-foreground shadow-sm",
        "transition-[opacity,transform] duration-200 ease-out",
        raised && "-translate-y-14",
        hidden && "pointer-events-none opacity-0",
      )}
      aria-label={label}
      aria-pressed={flipped}
      aria-hidden={hidden}
      disabled={!active || hidden}
      onClick={onClick}
    >
      <RotateCw className="size-3" aria-hidden />
      <span className={cn("eyebrow text-[0.58rem]", mobile !== desktop && "hidden sm:inline")}>
        {desktop}
      </span>
      {mobile !== desktop && <span className="eyebrow text-[0.58rem] sm:hidden">{mobile}</span>}
    </button>
  );
}

function FigureBackText({ text, active }: { text: string; active: boolean }) {
  const columnsRef = useRef<HTMLSpanElement>(null);
  const [page, setPage] = useState(0);
  const [pageCount, setPageCount] = useState(1);
  const labels = projectsContent.detail.interactionLabels.gallery;

  useEffect(() => {
    const columns = columnsRef.current;
    if (!active || !columns) return;

    const measure = () => {
      if (!columns.clientWidth) return;
      const count = Math.max(1, Math.round(columns.scrollWidth / columns.clientWidth));
      setPageCount(count);
      setPage((current) => Math.min(current, count - 1));
    };

    measure();
    let frame = 0;
    const measureAfterLayout = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    };
    const observer =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measureAfterLayout);
    observer?.observe(columns);
    window.addEventListener("resize", measure);
    document.fonts?.addEventListener("loadingdone", measure);
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", measure);
      document.fonts?.removeEventListener("loadingdone", measure);
    };
  }, [active, text]);

  return (
    <>
      <span className="figure-back-text text-sm leading-relaxed text-muted-foreground sm:text-base">
        <span
          ref={columnsRef}
          className="figure-back-columns"
          style={{ transform: `translateX(-${page * 100}%)` }}
        >
          {text}
        </span>
      </span>
      {pageCount > 1 && (
        <span
          data-gallery-pagination
          className="absolute bottom-3 left-3 z-20 inline-flex items-center gap-1 rounded-sm border bg-card/90 text-foreground shadow-sm"
        >
          <button
            type="button"
            className="grid size-6 place-items-center disabled:opacity-40"
            aria-label={labels.previousDetailsPage}
            disabled={!active || page === 0}
            onClick={() => setPage((current) => Math.max(0, current - 1))}
          >
            <ChevronLeft className="size-3" aria-hidden />
          </button>
          <span
            className="font-mono text-[0.65rem] tabular-nums"
            aria-live="polite"
            aria-label={formatTemplate(labels.detailsPageStatus, {
              page: String(page + 1),
              total: String(pageCount),
            })}
          >
            {page + 1}/{pageCount}
          </span>
          <button
            type="button"
            className="grid size-6 place-items-center disabled:opacity-40"
            aria-label={labels.nextDetailsPage}
            disabled={!active || page === pageCount - 1}
            onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))}
          >
            <ChevronRight className="size-3" aria-hidden />
          </button>
        </span>
      )}
    </>
  );
}

/** One gallery image with a flip-to-read back. Items without `src` show a labelled placeholder. */
export function Figure({ item, className }: { item: GalleryItem; className?: string }) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const fullscreenFallbackRef = useRef<HTMLDialogElement>(null);
  const controlsTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const videoHovered = useRef(false);
  const videoSrc = item.kind === "video" ? item.src : undefined;
  const imageSrc = item.kind !== "video" ? item.src : undefined;
  const flipButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFlipFocus = useRef(false);
  const controlsVisible = hasStarted && showControls && !isFlipped;
  const Icon = kindIcon[item.kind];
  const kindLabel = projectsContent.detail.figureKinds[item.kind];
  const labels = projectsContent.detail.interactionLabels.gallery;
  useEffect(() => () => clearTimeout(controlsTimer.current), []);
  useEffect(() => {
    if (restoreFlipFocus.current) {
      flipButtonRef.current?.focus();
      restoreFlipFocus.current = false;
    }
  }, [isFlipped]);

  const revealControls = () => {
    clearTimeout(controlsTimer.current);
    setShowControls(true);
    controlsTimer.current = setTimeout(() => {
      const video = videoRef.current;
      if (
        document.fullscreenElement === video ||
        video?.matches(":focus-visible") ||
        (video?.paused && videoHovered.current)
      )
        return;
      setShowControls(false);
    }, controlsIdleMs);
  };

  const showImageFullscreen = async () => {
    try {
      if (imageRef.current?.requestFullscreen) {
        await imageRef.current.requestFullscreen();
        return;
      }
    } catch {
      // Embedded browsers can deny native fullscreen.
    }
    fullscreenFallbackRef.current?.showModal();
  };
  const accessibleLabel = formatTemplate(
    isFlipped
      ? videoSrc
        ? labels.showVideoAccessibleLabelTemplate
        : labels.showImageAccessibleLabelTemplate
      : labels.showDetailsAccessibleLabelTemplate,
    {
      figurePrefix: projectsContent.card.figurePrefix,
      figure: item.figure,
      caption: item.caption,
      alt: item.alt,
    },
  );
  const toggleFlip = () => {
    restoreFlipFocus.current = document.activeElement === flipButtonRef.current;
    if (!isFlipped && videoRef.current) {
      videoRef.current.pause();
      setIsPlaying(false);
    }
    setIsFlipped(!isFlipped);
  };
  return (
    <figure className={cn("group", className)}>
      <div
        className="figure-flip group/figure relative block aspect-[4/3] w-full rounded-md"
        data-flipped={isFlipped}
        onMouseEnter={() => {
          if (!videoSrc) return;
          videoHovered.current = true;
          if (hasStarted && !isFlipped) revealControls();
        }}
        onMouseLeave={() => {
          if (!videoSrc) return;
          videoHovered.current = false;
          if (hasStarted && !isPlaying && !isFlipped) revealControls();
        }}
      >
        <span
          className={cn("figure-flip-inner", (!videoSrc || isFlipped) && "cursor-pointer")}
          onClick={(event) => {
            if (
              event.target instanceof Element &&
              event.target.closest("button, [data-gallery-pagination]")
            )
              return;
            if (imageRef.current && document.fullscreenElement === imageRef.current) {
              void document.exitFullscreen().catch(() => {});
              return;
            }
            if (!videoSrc || isFlipped) toggleFlip();
          }}
        >
          <span
            className="figure-flip-face overflow-hidden rounded-md border bg-muted shadow-card"
            aria-hidden={isFlipped}
          >
            {videoSrc ? (
              <video
                ref={videoRef}
                src={videoSrc}
                aria-label={item.alt}
                controls={controlsVisible}
                tabIndex={isFlipped ? -1 : undefined}
                playsInline
                preload="metadata"
                onPlay={() => {
                  setHasStarted(true);
                  setIsPlaying(true);
                  revealControls();
                }}
                onPause={() => {
                  setIsPlaying(false);
                  revealControls();
                }}
                onEnded={() => {
                  setIsPlaying(false);
                  revealControls();
                }}
                onPointerEnter={() => hasStarted && revealControls()}
                onPointerMove={() => hasStarted && revealControls()}
                onPointerDown={() => hasStarted && revealControls()}
                onFocus={() => hasStarted && revealControls()}
                onBlur={() => hasStarted && revealControls()}
                className={cn("size-full bg-black", isPlaying ? "object-contain" : "object-cover")}
              >
                {item.alt}
              </video>
            ) : item.src ? (
              <img
                ref={imageRef}
                src={item.src}
                alt={item.alt}
                loading="lazy"
                width={1408}
                height={1008}
                className="gallery-fullscreen-image size-full object-cover transition-transform duration-700 group-hover/figure:scale-[1.02]"
              />
            ) : (
              <span
                className="blueprint flex size-full flex-col items-center justify-center gap-3 text-muted-foreground"
                role="img"
                aria-label={item.alt}
              >
                <Icon className="size-8 text-accent" aria-hidden />
                <span className="eyebrow">
                  {kindLabel} — {projectsContent.detail.placeholderSuffix}
                </span>
              </span>
            )}
            {imageSrc && (
              <button
                type="button"
                className="group/fullscreen absolute bottom-3 left-3 z-20 grid size-8 place-items-center rounded-sm border bg-card/90 text-foreground shadow-sm"
                aria-label={labels.viewImageFullscreen}
                disabled={isFlipped}
                onClick={() => void showImageFullscreen()}
              >
                <Maximize className="size-4" aria-hidden />
                <span
                  aria-hidden
                  className="pointer-events-none absolute bottom-full left-0 mb-2 hidden whitespace-nowrap rounded-sm bg-card px-2 py-1 text-xs shadow-sm group-hover/fullscreen:block group-focus-visible/fullscreen:block"
                >
                  {labels.viewImageFullscreen}
                </span>
              </button>
            )}
            <FlipCue
              desktop={videoSrc ? labels.videoFlipForDetails : labels.flipForDetails}
              mobile={videoSrc ? labels.videoFlipForDetails : labels.tapForDetails}
              label={accessibleLabel}
              flipped={false}
              active={!isFlipped}
              hidden={isPlaying}
              raised={controlsVisible}
              buttonRef={flipButtonRef}
              onClick={toggleFlip}
            />
          </span>
          <span
            className="figure-flip-face figure-flip-back overflow-hidden rounded-md border bg-surface text-center"
            aria-hidden={!isFlipped}
          >
            <FigureBackText text={item.backText} active={isFlipped} />
            <FlipCue
              desktop={labels.flipBack}
              mobile={labels.tapToReturn}
              label={accessibleLabel}
              flipped
              active={isFlipped}
              buttonRef={flipButtonRef}
              onClick={toggleFlip}
            />
          </span>
        </span>
        {videoSrc && !isPlaying && !controlsVisible && !isFlipped && (
          <button
            type="button"
            className="absolute left-1/2 top-1/2 z-20 grid size-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white shadow-sm hover:bg-black/75"
            aria-label={formatTemplate(labels.playVideoAccessibleLabelTemplate, {
              caption: item.caption,
            })}
            onClick={(event) => {
              const video = videoRef.current;
              const usedKeyboard = event.detail === 0;
              void video
                ?.play()
                .then(() => {
                  if (usedKeyboard) video.focus();
                })
                .catch(() => {});
            }}
          >
            <Play className="size-7 fill-current" aria-hidden />
          </button>
        )}
      </div>
      <figcaption className="mt-3 flex gap-3 text-sm">
        <span className="eyebrow shrink-0 pt-0.5 text-accent">
          {projectsContent.card.figurePrefix} {item.figure}
        </span>
        <span className="text-muted-foreground">{item.caption}</span>
      </figcaption>
      {imageSrc && (
        <dialog
          ref={fullscreenFallbackRef}
          aria-label={item.caption}
          className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-black text-white"
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
        >
          <img
            src={imageSrc}
            alt={item.alt}
            loading="lazy"
            className="size-full cursor-zoom-out object-contain"
            onClick={() => fullscreenFallbackRef.current?.close()}
          />
          <button
            type="button"
            className="absolute right-4 top-4 grid size-10 place-items-center rounded-sm bg-black/70"
            aria-label={labels.closeFullscreenImage}
            onClick={() => fullscreenFallbackRef.current?.close()}
          >
            <X className="size-5" aria-hidden />
          </button>
        </dialog>
      )}
    </figure>
  );
}
