import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Check } from "lucide-react";
import type { ReactNode } from "react";

import { renderInlineCopy } from "@/components/site/inline-copy";
import { Figure } from "@/components/site/Figure";
import { HumanStory } from "@/components/site/HumanStory";
import { ProcessFlow } from "@/components/site/ProcessFlow";
import { Reveal } from "@/components/site/Reveal";
import { Button } from "@/components/ui/button";
import projectsContent from "@/content/projects-page.json";
import { getProject, projects, type GalleryItem } from "@/content/projects";
import { site } from "@/content/site";
import { plainInlineText } from "@/lib/inline-text";

export const Route = createFileRoute("/projects/$slug")({
  loader: ({ params }) => {
    const project = getProject(params.slug);
    if (!project) throw notFound();
    return { slug: project.slug, title: project.title, summary: project.summary };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          {
            title: plainInlineText(
              projectsContent.meta.detailTitle
                .replace("{title}", loaderData.title)
                .replace("{name}", site.name),
            ),
          },
          { name: "description", content: plainInlineText(loaderData.summary) },
          { property: "og:title", content: plainInlineText(loaderData.title) },
          { property: "og:description", content: plainInlineText(loaderData.summary) },
          { property: "og:type", content: "article" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: plainInlineText(projectsContent.detail.notFoundTitle) }, { name: "robots", content: "noindex" }],
  }),
  notFoundComponent: ProjectNotFound,
  component: ProjectPage,
});

function ProjectNotFound() {
  return (
    <div className="container-page py-32 text-center">
      <h1 className="text-3xl font-semibold">{renderInlineCopy(projectsContent.detail.notFoundTitle)}</h1>
      <p className="mt-3 text-muted-foreground">{renderInlineCopy(projectsContent.detail.notFoundDescription)}</p>
      <Button asChild className="mt-8">
        <Link to="/projects">{renderInlineCopy(projectsContent.detail.backToProjects, { links: false })}</Link>
      </Button>
    </div>
  );
}

function Block({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <Reveal
      as="section"
      className="grid gap-4 border-t py-10 md:grid-cols-[14rem_1fr] md:gap-10 md:py-14"
    >
      <h2 className="flex items-baseline gap-3 text-xl font-semibold">
        <span className="font-mono text-sm text-accent">{renderInlineCopy(n)}</span>
        {renderInlineCopy(title)}
      </h2>
      <div className="max-w-2xl text-[1.05rem] leading-relaxed text-muted-foreground">
        {children}
      </div>
    </Reveal>
  );
}

function OutcomeCopy({ text }: { text: string }) {
  return text.split("\n\n").map((paragraph, index) => (
    <p key={index} className="not-first:mt-4 [&_a>strong]:font-semibold">
      {renderInlineCopy(paragraph)}
    </p>
  ));
}

function GalleryGrid({ items }: { items: GalleryItem[] }) {
  return (
    <div className="mt-8 grid gap-8 sm:grid-cols-2">
      {items.map((item, index) => (
        <Reveal key={item.figure} delay={(index % 2) * 80}>
          <Figure item={item} />
        </Reveal>
      ))}
    </div>
  );
}

function ProjectPage() {
  const { slug } = Route.useLoaderData();
  const project = getProject(slug)!;
  const redesign = project.redesign;
  const idx = projects.findIndex((p) => p.slug === slug);
  const next = projects[(idx + 1) % projects.length];

  return (
    <article>
      <header className="blueprint-wash border-b bg-surface">
        <div className="container-page animate-rise py-12 md:py-20">
          <Link
            to="/projects"
            className="eyebrow inline-flex items-center gap-2 text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden /> {renderInlineCopy(projectsContent.detail.allProjects, { links: false })}
          </Link>
          <p className="eyebrow mt-8 text-accent">
            {renderInlineCopy(project.category)} · {renderInlineCopy(project.year)}
          </p>
          <h1 className="mt-4 max-w-4xl text-4xl font-semibold leading-[1.08] md:text-6xl">
            {renderInlineCopy(project.title)}
          </h1>
          <p className="mt-6 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            {renderInlineCopy(project.summary)}
          </p>

          <dl className="mt-10 grid gap-6 border-t pt-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { k: projectsContent.detail.metadataLabels.role, v: project.role },
              { k: projectsContent.detail.metadataLabels.duration, v: project.duration },
              { k: projectsContent.detail.metadataLabels.context, v: project.context },
              { k: projectsContent.detail.metadataLabels.tools, v: project.tools.join(", ") },
            ]
              .filter(({ v }) => v)
              .map((d) => (
                <div key={d.k}>
                  <dt className="eyebrow text-muted-foreground">{renderInlineCopy(d.k)}</dt>
                  <dd className="mt-2 text-sm leading-relaxed">{renderInlineCopy(d.v)}</dd>
                </div>
              ))}
          </dl>
        </div>
      </header>

      <div className="bg-card py-12 md:py-16">
        <div className="container-page">
          <figure className="crop-marks animate-rise [animation-delay:120ms]">
            <img
              src={project.cover.src}
              alt={plainInlineText(project.cover.alt)}
              width={1408}
              height={1008}
              className="aspect-[16/9] w-full rounded-md object-cover shadow-lift"
            />
          </figure>

          {project.metrics.length > 0 && (
            <dl className="mt-12 grid grid-cols-3 gap-px overflow-hidden rounded-md border bg-border">
              {project.metrics.map((m) => (
                <div key={m.label} className="flex flex-col-reverse justify-end gap-1 bg-card p-5 md:p-8">
                  <dt className="eyebrow text-[0.62rem] text-muted-foreground md:text-xs">
                    {renderInlineCopy(m.label)}
                  </dt>
                  <dd className="font-display text-2xl font-semibold text-primary md:text-4xl">
                    {renderInlineCopy(m.value)}
                  </dd>
                </div>
              ))}
            </dl>
          )}

          <div className="mt-12">
            <HumanStory
              number={projectsContent.detail.sections.humanStory.number}
              title={projectsContent.detail.sections.humanStory.title}
              story={project.humanStory}
            />
            <Block
              n={projectsContent.detail.sections.problem.number}
              title={projectsContent.detail.sections.problem.title}
            >
              <p>{renderInlineCopy(project.problem)}</p>
            </Block>
            <Block
              n={projectsContent.detail.sections.requirements.number}
              title={projectsContent.detail.sections.requirements.title}
            >
              <ul className="space-y-3">
                {project.requirements.map((r) => (
                  <li key={r} className="flex gap-3">
                    <Check className="mt-1 size-4 shrink-0 text-accent" aria-hidden />
                    <span>{renderInlineCopy(r)}</span>
                  </li>
                ))}
              </ul>
            </Block>
            <Block
              n={projectsContent.detail.sections.initialAssessment.number}
              title={projectsContent.detail.sections.initialAssessment.title}
            >
              <p>{renderInlineCopy(project.initialAssessment)}</p>
            </Block>
            <ProcessFlow
              number={projectsContent.detail.sections.process.number}
              title={projectsContent.detail.sections.process.title}
              nodes={project.processFlow}
              projectTitle={project.title}
            />
            {redesign && (
              <>
                <Block n={redesign.reassessment.number} title={redesign.reassessment.title}>
                  <OutcomeCopy text={redesign.reassessment.body} />
                </Block>
                <ProcessFlow
                  number={redesign.process.number}
                  title={redesign.process.title}
                  nodes={redesign.process.nodes}
                  projectTitle={project.title}
                  scope="redesign"
                />
              </>
            )}
            <Block
              n={redesign?.outcomeNumber ?? projectsContent.detail.sections.outcome.number}
              title={projectsContent.detail.sections.outcome.title}
            >
              <OutcomeCopy text={project.outcome} />
              {project.relatedProject && (
                <Link
                  to="/projects/$slug"
                  params={{ slug: project.relatedProject.slug }}
                  className="mt-4 inline-block font-semibold text-primary underline underline-offset-4"
                >
                  {renderInlineCopy(project.relatedProject.label, { links: false })}
                </Link>
              )}
            </Block>
          </div>

          <section
            className="mt-10 rounded-md border bg-surface p-6 md:p-10"
            aria-labelledby="gallery-heading"
          >
            <h2 id="gallery-heading" className="flex items-baseline gap-3 text-xl font-semibold">
              <span className="font-mono text-sm text-accent">
                {renderInlineCopy(
                  redesign?.galleryNumber ?? projectsContent.detail.sections.gallery.number,
                )}
              </span>
              {renderInlineCopy(projectsContent.detail.sections.gallery.title)}
            </h2>
            {redesign ? (
              <div className="mt-8">
                <div className="pb-8">
                  <h3 className="text-lg font-semibold">
                    {renderInlineCopy(redesign.galleryTitles.capstone)}
                  </h3>
                  <GalleryGrid items={project.gallery.filter((item) => item.phase === "capstone")} />
                </div>
                <div className="border-t pt-8">
                  <h3 className="text-lg font-semibold">
                    {renderInlineCopy(redesign.galleryTitles.redesign)}
                  </h3>
                  <GalleryGrid items={project.gallery.filter((item) => item.phase !== "capstone")} />
                </div>
              </div>
            ) : (
              <GalleryGrid items={project.gallery} />
            )}
          </section>
        </div>
      </div>

      {next && next.slug !== slug && (
        <Link
          to="/projects/$slug"
          params={{ slug: next.slug }}
          className="group block border-t bg-inverse text-inverse-foreground"
        >
          <div className="container-page flex items-center justify-between gap-6 py-12">
            <div>
              <p className="eyebrow text-inverse-muted">{renderInlineCopy(projectsContent.detail.nextProject, { links: false })}</p>
              <p className="mt-2 font-display text-2xl font-semibold md:text-3xl">{renderInlineCopy(next.title, { links: false })}</p>
            </div>
            <ArrowRight
              className="size-7 shrink-0 text-accent transition-transform group-hover:translate-x-1"
              aria-hidden
            />
          </div>
        </Link>
      )}
    </article>
  );
}
