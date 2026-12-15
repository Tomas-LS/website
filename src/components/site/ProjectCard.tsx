import { Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";

import { renderInlineCopy } from "@/components/site/inline-copy";
import projectsContent from "@/content/projects-page.json";
import type { Project } from "@/content/projects";
import { plainInlineText } from "@/lib/inline-text";

export function ProjectCard({ project }: { project: Project }) {
  return (
    <article className="group relative isolate flex h-full flex-col overflow-hidden rounded-md border bg-card shadow-card transition-all duration-300 hover:-translate-y-1 hover:shadow-lift [&_[data-inline-link]]:relative [&_[data-inline-link]]:z-10">
      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
        <img
          src={project.cover.src}
          alt={plainInlineText(project.cover.alt)}
          loading="lazy"
          width={1408}
          height={1008}
          className="size-full object-cover transition-transform duration-700 group-hover:scale-[1.03]"
        />
        <span className="eyebrow absolute left-3 top-3 rounded-sm bg-background/90 px-2 py-1 text-[0.62rem] text-foreground">
          {renderInlineCopy(projectsContent.card.figurePrefix)} {String(project.order).padStart(2, "0")}
        </span>
      </div>
      <div className="flex flex-1 flex-col p-6">
        <p className="eyebrow text-accent">
          {renderInlineCopy(project.category)} · {renderInlineCopy(project.year)}
        </p>
        <h3 className="mt-3 text-xl font-semibold leading-snug">{renderInlineCopy(project.title)}</h3>
        <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">
          {renderInlineCopy(project.summary)}
        </p>
        <Link
          to="/projects/$slug"
          params={{ slug: project.slug }}
          aria-label={`${plainInlineText(projectsContent.card.readCaseStudy)}: ${plainInlineText(project.title)}`}
          className="mt-6 inline-flex items-center gap-1.5 text-sm font-medium text-primary after:absolute after:inset-0 focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
        >
          {renderInlineCopy(projectsContent.card.readCaseStudy, { links: false })}
          <ArrowUpRight
            className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5"
            aria-hidden
          />
        </Link>
      </div>
    </article>
  );
}
