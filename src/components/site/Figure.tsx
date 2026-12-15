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

import { renderInlineCopy } from "@/components/site/inline-copy";
import projectsContent from "@/content/projects-page.json";
import type { GalleryItem } from "@/content/projects";
import { formatTemplate } from "@/lib/format-template";
import { plainInlineText } from "@/lib/inline-text";
import { cn } from "@/lib/utils";

const kindIcon = { photo: Camera, cad: Box, drawing: PenTool, test: Ruler, video: Video } as const;
const controlsIdleMs = 3000;
const imagePreviewClass =
  "gallery-fullscreen-image gallery-image-preview size-full object-cover transition-transform duration-700";

function FlipCue({
  desktop,
  mobile,
  label,
  flipped,
  active,
  hidden = false,
  raised = false,
  inToolbar = false,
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
  inToolbar?: boolean;
  buttonRef: Ref<HTMLButtonElement>;
  onClick: () => void;
}) {
  return (
    <button
      ref={active ? buttonRef : undefined}
      type="button"
      className={cn(
        "inline-flex items-center gap-1.5 rounded-sm border bg-card/90 px-2 py-1 text-foreground shadow-sm",
        inToolbar ? "pointer-events-auto col-start-3 row-start-1" : "absolute bottom-3 right-3 z-20",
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
      <span
        className={cn(
          "eyebrow text-[0.58rem]",
          mobile !== desktop && "hidden sm:inline",
          inToolbar && "figure-slide-flip-label",
        )}
      >
        {renderInlineCopy(desktop, { links: false })}
      </span>
      {mobile !== desktop && (
        <span className={cn("eyebrow text-[0.58rem] sm:hidden", inToolbar && "figure-slide-flip-label")}>
          {renderInlineCopy(mobile, { links: false })}
        </span>
      )}
      {inToolbar && (
        <span className="figure-slide-flip-compact eyebrow text-[0.58rem]">
          {renderInlineCopy(projectsContent.detail.interactionLabels.gallery.compactFlipForDetails, { links: false })}
        </span>
      )}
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
          onFocus={({ target, currentTarget }) => {
            if (!(target instanceof HTMLAnchorElement)) return;
            const lines = Array.from(target.getClientRects());
            const firstLine = lines[0];
            const columns = currentTarget.getBoundingClientRect();
            if (!firstLine || !columns.width) return;
            const pageForLine = (line: DOMRect) =>
              Math.floor((line.left - columns.left + 1) / columns.width);
            if (lines.some((line) => pageForLine(line) === page)) return;
            // Keyboard focus can reach a link in a clipped column. Bring it into view.
            setPage(Math.max(0, Math.min(pageForLine(firstLine), pageCount - 1)));
          }}
        >
          {renderInlineCopy(text)}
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
            aria-label={plainInlineText(labels.previousDetailsPage)}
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
            aria-label={plainInlineText(labels.nextDetailsPage)}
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

function FigurePageArrows({
  page,
  count,
  onChange,
}: {
  page: number;
  count: number;
  onChange: (page: number) => void;
}) {
  const previous = useRef<HTMLButtonElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef<{ page: number; direction: "previous" | "next" } | null>(null);
  const labels = projectsContent.detail.interactionLabels.gallery;

  useEffect(() => {
    const pending = restoreFocus.current;
    restoreFocus.current = null;
    if (pending?.page === page && document.activeElement === document.body) {
      (pending.direction === "previous" ? previous : next).current?.focus();
    }
  }, [page]);

  const arrows = [
    {
      destination: page - 1,
      ref: previous,
      edge: "left-3",
      label: labels.previousImage,
      Icon: ChevronLeft,
    },
    {
      destination: page + 1,
      ref: next,
      edge: "right-3",
      label: labels.nextImage,
      Icon: ChevronRight,
    },
  ];

  return arrows
    .filter(({ destination }) => destination >= 0 && destination < count)
    .map(({ destination, ref, edge, label, Icon }) => (
      <button
        key={edge}
        ref={ref}
        type="button"
        data-gallery-page-control
        className={cn(
          "absolute top-1/2 z-20 grid size-9 -translate-y-1/2 place-items-center rounded-sm border bg-card/90 text-foreground shadow-sm",
          edge,
        )}
        aria-label={plainInlineText(label)}
        onClick={(event) => {
          restoreFocus.current = null;
          if (event.currentTarget === document.activeElement) {
            if (destination === 0) restoreFocus.current = { page: destination, direction: "next" };
            if (destination === count - 1) {
              restoreFocus.current = { page: destination, direction: "previous" };
            }
          }
          onChange(destination);
        }}
      >
        <Icon className="size-5" aria-hidden />
      </button>
    ));
}

function FigurePageDots({
  page,
  count,
  onChange,
}: {
  page: number;
  count: number;
  onChange: (page: number) => void;
}) {
  const labels = projectsContent.detail.interactionLabels.gallery;

  return (
    // The flip button alone sets the toolbar height. The dots are centered on that line.
    <span className="relative col-start-2 row-start-1 h-0 min-w-0">
      <span className="absolute inset-x-0 top-0 flex -translate-y-1/2 justify-center">
        <span
          data-gallery-image-dots
          className="pointer-events-auto flex max-w-full items-center px-1 text-foreground"
        >
          {Array.from({ length: count }, (_, index) => (
            <button
              key={index}
              type="button"
              data-gallery-page-control
              data-current={index === page ? "true" : undefined}
              aria-current={index === page ? "true" : undefined}
              aria-label={formatTemplate(labels.showImagePage, {
                page: String(index + 1),
                total: String(count),
              })}
              className="grid h-6 w-6 min-w-0 shrink place-items-center rounded-full hover:text-accent"
              onClick={() => onChange(index)}
            >
              <svg
                viewBox="0 0 12 12"
                aria-hidden="true"
                className="block h-auto w-3 max-w-full"
                fill={index === page ? "currentColor" : "none"}
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <circle cx="6" cy="6" r="4.25" />
              </svg>
            </button>
          ))}
        </span>
      </span>
      <span className="sr-only" aria-live="polite">
        {formatTemplate(labels.imagePageStatus, {
          page: String(page + 1),
          total: String(count),
        })}
      </span>
    </span>
  );
}

/** One gallery figure with a flip-to-read back, even when the media is unavailable. */
export function Figure({ item, className }: { item: GalleryItem; className?: string }) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasStarted, setHasStarted] = useState(false);
  const [showControls, setShowControls] = useState(false);
  const [page, setPage] = useState(0);
  const [failedSources, setFailedSources] = useState<Set<string>>(() => new Set());
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const pageImages = useRef(new Map<number, HTMLImageElement>());
  const pageRequest = useRef(0);
  const imageDialogRef = useRef<HTMLDialogElement>(null);
  const fullscreenViewerRef = useRef<HTMLDivElement>(null);
  const controlsTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const videoHovered = useRef(false);
  const isVideo = item.kind === "video";
  const pageCount = item.pages?.length || 1;
  const currentPage = Math.min(page, pageCount - 1);
  const hasPages = pageCount > 1;
  const imagePages = !isVideo && hasPages ? item.pages : undefined;
  const media = item.pages?.[currentPage] ?? item;
  const mediaSrc = media.src && !failedSources.has(media.src) ? media.src : undefined;
  const videoSrc = isVideo ? mediaSrc : undefined;
  const imageSrc = !isVideo ? mediaSrc : undefined;
  const flipButtonRef = useRef<HTMLButtonElement>(null);
  const restoreFlipFocus = useRef(false);
  const controlsVisible = Boolean(videoSrc && hasStarted && showControls && !isFlipped);
  const Icon = kindIcon[item.kind];
  const placeholderLabels = projectsContent.detail.mediaPlaceholders[isVideo ? "video" : "image"];
  const authoredAlt = media.alt ?? item.alt;
  const alt = plainInlineText(authoredAlt);
  const placeholderLabel = media.pathNotFound
    ? placeholderLabels.notFound
    : media.src
      ? placeholderLabels.loadFailed
      : placeholderLabels.pending;
  const labels = projectsContent.detail.interactionLabels.gallery;
  useEffect(() => () => clearTimeout(controlsTimer.current), []);
  useEffect(() => {
    if (restoreFlipFocus.current) {
      flipButtonRef.current?.focus();
      restoreFlipFocus.current = false;
    }
  }, [isFlipped]);
  useEffect(() => {
    const viewer = fullscreenViewerRef.current;
    const dialog = imageDialogRef.current;
    if (!imagePages || !viewer || !dialog) return;

    const closeAfterFullscreenExit = () => {
      if (document.fullscreenElement !== viewer) dialog.close();
    };
    viewer.addEventListener("fullscreenchange", closeAfterFullscreenExit);
    return () => viewer.removeEventListener("fullscreenchange", closeAfterFullscreenExit);
  }, [imagePages]);

  const resetPlayback = () => {
    setIsPlaying(false);
    setHasStarted(false);
    setShowControls(false);
    clearTimeout(controlsTimer.current);
  };

  const handleMediaError = (src: string) => {
    setFailedSources((current) => (current.has(src) ? current : new Set(current).add(src)));
    if (isVideo) resetPlayback();
  };

  const changePage = (nextPage: number) => {
    const request = ++pageRequest.current;
    if (nextPage === currentPage) return;
    const nextImage = pageImages.current.get(nextPage);
    if (nextImage?.decode) {
      // Keep the current frame on screen until the requested image can be painted.
      void nextImage.decode().then(
        () => {
          if (request === pageRequest.current) setPage(nextPage);
        },
        () => {
          if (request !== pageRequest.current) return;
          const src = imagePages?.[nextPage]?.src;
          if (src) handleMediaError(src);
          setPage(nextPage);
        },
      );
      return;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      resetPlayback();
    }
    setPage(nextPage);
  };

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
    const dialog = imageDialogRef.current;
    // Keep the fullscreen target mounted as the carousel changes images.
    const target = imagePages ? fullscreenViewerRef.current : imageRef.current;
    if (imagePages) dialog?.showModal();
    try {
      if (target?.requestFullscreen) {
        await target.requestFullscreen();
        return;
      }
    } catch {
      // Embedded browsers can deny native fullscreen.
    }
    if (!imagePages && dialog && !dialog.open) dialog.showModal();
  };
  const closeImageViewer = () => {
    if (fullscreenViewerRef.current && document.fullscreenElement === fullscreenViewerRef.current) {
      void document.exitFullscreen().catch(() => {});
    } else {
      imageDialogRef.current?.close();
    }
  };
  const placeholder = (
    <span
      className="blueprint flex size-full flex-col items-center justify-center gap-3 text-muted-foreground"
      role="img"
      aria-label={alt ? `${plainInlineText(placeholderLabel)}: ${alt}` : plainInlineText(placeholderLabel)}
    >
      <Icon className="size-8 text-accent" aria-hidden />
      <span className="eyebrow">{renderInlineCopy(placeholderLabel, { links: false })}</span>
    </span>
  );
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
      alt: authoredAlt,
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
        className="figure-flip relative block aspect-[4/3] w-full rounded-md"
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
              event.target.closest("a, button, [data-gallery-pagination]")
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
            className={cn(
              "figure-flip-face overflow-hidden rounded-md border bg-muted shadow-card",
              hasPages && "figure-paged-front",
            )}
            aria-hidden={isFlipped}
            inert={isFlipped}
          >
            {imagePages?.map((image, index) => {
              const src = image.src;
              if (!src || failedSources.has(src)) return null;
              const active = index === currentPage;
              return (
                <img
                  key={index}
                  ref={(element) => {
                    if (element) pageImages.current.set(index, element);
                    else pageImages.current.delete(index);
                  }}
                  src={src}
                  alt={plainInlineText(image.alt ?? item.alt)}
                  aria-hidden={!active || undefined}
                  loading="eager"
                  onError={() => handleMediaError(src)}
                  width={1408}
                  height={1008}
                  className={cn(
                    imagePreviewClass,
                    "absolute inset-0",
                    !active && "pointer-events-none opacity-0",
                  )}
                />
              );
            })}
            {videoSrc && (
              <video
                key={videoSrc}
                ref={videoRef}
                src={videoSrc}
                aria-label={alt}
                controls={controlsVisible}
                tabIndex={isFlipped ? -1 : undefined}
                playsInline
                preload="metadata"
                onError={() => handleMediaError(videoSrc)}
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
                {alt}
              </video>
            )}
            {imageSrc && !imagePages && (
              <img
                key={imageSrc}
                ref={imageRef}
                src={imageSrc}
                alt={alt}
                loading="lazy"
                onError={() => handleMediaError(imageSrc)}
                width={1408}
                height={1008}
                className={imagePreviewClass}
              />
            )}
            {!mediaSrc && placeholder}
            {hasPages && (
              <FigurePageArrows page={currentPage} count={pageCount} onChange={changePage} />
            )}
            <span
              className={cn(
                hasPages
                  ? "pointer-events-none absolute inset-x-3 bottom-3 z-20 grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-1"
                  : "contents",
                hasPages && controlsVisible && "-translate-y-14",
              )}
            >
              {imageSrc && (
                <button
                  type="button"
                  className={cn(
                    "group/fullscreen grid size-8 place-items-center rounded-sm border bg-card/90 text-foreground shadow-sm",
                    hasPages
                      ? "pointer-events-auto absolute bottom-0 left-0"
                      : "absolute bottom-3 left-3 z-20",
                  )}
                  aria-label={plainInlineText(labels.viewImageFullscreen)}
                  disabled={isFlipped}
                  onClick={() => void showImageFullscreen()}
                >
                  <Maximize className="size-4" aria-hidden />
                  <span
                    aria-hidden
                    className="pointer-events-none absolute bottom-full left-0 mb-2 hidden whitespace-nowrap rounded-sm bg-card px-2 py-1 text-xs shadow-sm group-hover/fullscreen:block group-focus-visible/fullscreen:block"
                  >
                    {renderInlineCopy(labels.viewImageFullscreen, { links: false })}
                  </span>
                </button>
              )}
              {hasPages && (
                <FigurePageDots page={currentPage} count={pageCount} onChange={changePage} />
              )}
              <FlipCue
                desktop={videoSrc ? labels.videoFlipForDetails : labels.flipForDetails}
                mobile={videoSrc ? labels.videoFlipForDetails : labels.tapForDetails}
                label={accessibleLabel}
                flipped={false}
                active={!isFlipped}
                hidden={isPlaying}
                raised={!hasPages && controlsVisible}
                inToolbar={hasPages}
                buttonRef={flipButtonRef}
                onClick={toggleFlip}
              />
            </span>
          </span>
          <span
            className="figure-flip-face figure-flip-back overflow-hidden rounded-md border bg-surface text-center"
            aria-hidden={!isFlipped}
            inert={!isFlipped}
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
          {renderInlineCopy(projectsContent.card.figurePrefix)} {renderInlineCopy(item.figure)}
        </span>
        <span className="text-muted-foreground">{renderInlineCopy(item.caption)}</span>
      </figcaption>
      {(imageSrc || imagePages) && (
        <dialog
          ref={imageDialogRef}
          aria-label={plainInlineText(item.caption)}
          className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none bg-black text-white"
          onCancel={(event) => {
            event.preventDefault();
            closeImageViewer();
          }}
          onClick={(event) => {
            if (event.target instanceof Element && !event.target.closest("button")) closeImageViewer();
          }}
          onKeyDown={(event) => {
            if (!imagePages || (event.key !== "ArrowLeft" && event.key !== "ArrowRight")) return;
            event.preventDefault();
            const destination = currentPage + (event.key === "ArrowLeft" ? -1 : 1);
            if (destination < 0 || destination >= pageCount) return;

            // The focused arrow may disappear at the end of the carousel.
            if (event.target instanceof Element && event.target.closest("[data-gallery-page-control]")) {
              fullscreenViewerRef.current?.focus();
            }
            changePage(destination);
          }}
        >
          <div ref={fullscreenViewerRef} tabIndex={-1} className="relative size-full bg-black">
            <button
              type="button"
              className="absolute right-4 top-4 z-20 grid size-10 place-items-center rounded-sm bg-black/70"
              aria-label={plainInlineText(labels.closeFullscreenImage)}
              onClick={closeImageViewer}
            >
              <X className="size-5" aria-hidden />
            </button>
            {imageSrc ? (
              <img
                src={imageSrc}
                alt={alt}
                loading="lazy"
                onError={() => handleMediaError(imageSrc)}
                className="size-full cursor-zoom-out object-contain"
              />
            ) : placeholder}
            {imagePages && (
              <>
                <FigurePageArrows page={currentPage} count={pageCount} onChange={changePage} />
                <span className="sr-only" aria-live="polite">
                  {formatTemplate(labels.imagePageStatus, {
                    page: String(currentPage + 1),
                    total: String(pageCount),
                  })}{" "}
                  {alt}
                </span>
              </>
            )}
          </div>
        </dialog>
      )}
    </figure>
  );
}
