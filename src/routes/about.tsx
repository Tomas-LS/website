import { createFileRoute, Link } from "@tanstack/react-router";
import { GraduationCap, Briefcase, FlaskConical } from "lucide-react";
import { Fragment } from "react";

import { renderInlineCopy, renderInlineRuns } from "@/components/site/inline-copy";
import { PageHeader } from "@/components/site/PageHeader";
import { Reveal } from "@/components/site/Reveal";
import { SectionHeading } from "@/components/site/SectionHeading";
import { Button } from "@/components/ui/button";
import aboutContent from "@/content/about.json";
import { site } from "@/content/site";
import { parseInlineText, plainInlineText, sliceInlineText } from "@/lib/inline-text";

function getTimelineIcon(key: string) {
  switch (key) {
    case "briefcase":
      return Briefcase;
    case "graduation":
      return GraduationCap;
    case "flask":
      return FlaskConical;
    default:
      throw new Error(`Unknown timeline icon "${key}".`);
  }
}

function renderTimelinePeriod(period: string) {
  if (aboutContent.experience.showMonths) return renderInlineCopy(period);

  const runs = parseInlineText(period);
  const text = runs.map((run) => run.text).join("");
  const years = new Map<string, number>();
  for (const match of text.matchAll(/\b\d{4}\b/g)) {
    if (!years.has(match[0])) years.set(match[0], match.index);
  }
  if (years.size === 0) return renderInlineRuns(runs);

  return [...years].map(([year, offset], index) => (
    <Fragment key={year}>
      {index > 0 && " – "}
      {renderInlineRuns(sliceInlineText(runs, offset, offset + year.length))}
    </Fragment>
  ));
}

export const Route = createFileRoute("/about")({
  head: () => {
    const title = plainInlineText(aboutContent.meta.title.replace("{name}", site.name));
    const description = plainInlineText(aboutContent.meta.description.replace("{name}", site.name));
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "profile" },
        { name: "twitter:card", content: "summary_large_image" },
      ],
    };
  },
  component: AboutPage,
});

function AboutPage() {
  return (
    <>
      <PageHeader
        eyebrow={aboutContent.heading.eyebrow}
        title={aboutContent.introduction.primary}
        lead={aboutContent.introduction.secondary.replace("{name}", site.name)}
        contentClassName="py-12 md:py-16"
      />

      <section className="border-b py-12 md:py-16">
        <div className="container-page grid gap-5 lg:grid-cols-[1fr_1.2fr]">
          <Reveal>
            <SectionHeading
              index={aboutContent.motivation.index}
              eyebrow={aboutContent.motivation.eyebrow}
              title={aboutContent.motivation.title}
            />
          </Reveal>
          <Reveal className="space-y-5 text-[1.05rem] leading-relaxed text-muted-foreground">
            {aboutContent.motivation.paragraphs.map((paragraph) => (
              <p key={paragraph}>{renderInlineCopy(paragraph)}</p>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="py-12 md:py-16">
        <div className="container-page grid gap-5 lg:grid-cols-[1fr_1.2fr]">
          <Reveal>
            <SectionHeading
              index={aboutContent.background.index}
              eyebrow={aboutContent.background.eyebrow}
              title={aboutContent.background.title}
            />
          </Reveal>
          <Reveal className="space-y-5 text-[1.05rem] leading-relaxed text-muted-foreground">
            {aboutContent.background.paragraphs.map((paragraph) => (
              <p key={paragraph}>{renderInlineCopy(paragraph)}</p>
            ))}
          </Reveal>
        </div>
      </section>

      <section className="border-y bg-surface-2 py-12 md:py-16">
        <div className="container-page">
          <Reveal>
            <SectionHeading
              index={aboutContent.experience.index}
              eyebrow={aboutContent.experience.eyebrow}
              title={aboutContent.experience.title}
            />
          </Reveal>
          <ol className="mt-12 space-y-4">
            {aboutContent.experience.entries.map((entry, i) => {
              const Icon = getTimelineIcon(entry.icon);
              return (
                <Reveal
                  as="li"
                  key={entry.title}
                  delay={i * 80}
                  className="grid gap-4 rounded-md border bg-card p-6 shadow-card md:grid-cols-[10rem_1fr] md:p-8"
                >
                  <div className="flex items-center gap-3 md:flex-col md:items-start">
                    <Icon className="size-5 text-accent" aria-hidden />
                    <span className="font-mono text-sm text-muted-foreground">
                      {renderTimelinePeriod(entry.period)}
                    </span>
                  </div>
                  <div>
                    <h3 className="text-xl font-semibold">{renderInlineCopy(entry.title)}</h3>
                    <p className="mt-1 text-sm font-medium text-accent">{renderInlineCopy(entry.organisation)}</p>
                    <p className="mt-3 leading-relaxed text-muted-foreground">{renderInlineCopy(entry.body)}</p>
                  </div>
                </Reveal>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="bg-surface py-12 md:py-16">
        <div className="container-page grid gap-x-12 gap-y-20 md:gap-y-28 lg:grid-cols-2 lg:gap-20">
          <Reveal>
            <SectionHeading
              index={aboutContent.interests.index}
              eyebrow={aboutContent.interests.eyebrow}
              title={aboutContent.interests.title}
            />
            <ul className="mt-8 divide-y border-y">
              {aboutContent.interests.items.map((interest) => (
                <li key={interest} className="py-4">
                  {renderInlineCopy(interest)}
                </li>
              ))}
            </ul>
          </Reveal>
          <Reveal>
            <SectionHeading
              index={aboutContent.goals.index}
              eyebrow={aboutContent.goals.eyebrow}
              title={aboutContent.goals.title}
              lead={aboutContent.goals.lead}
            />
            <Button asChild size="lg" className="mt-8">
              <Link to="/contact">{renderInlineCopy(aboutContent.goals.contactButton, { links: false })}</Link>
            </Button>
          </Reveal>
        </div>
      </section>
    </>
  );
}
