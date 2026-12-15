import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import aboutContent from "./about.json";
import contactContent from "./contact.json";
import homeContent from "./home.json";
import projectsPageContent from "./projects-page.json";
import skillsContent from "./skills-tools.json";
import { projectSlugs } from "./project-slugs";
import { prepareProcessNodes, projects } from "./projects";
import { findContentImage, resolveContentImage } from "./image-paths";
import { normalizeContentImagePath } from "../../vite-content-images";
import type { ProjectData } from "./projects";

const projectContentFiles = import.meta.glob<ProjectData>("./projects/*.json", {
  eager: true,
  import: "default",
});

function assertSourceAssetExists(path: string) {
  const assetPath = path
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/^assets\//, "");
  expect(existsSync(resolve(process.cwd(), "src/assets", assetPath))).toBe(true);
}

describe("editable page content", () => {
  it("discovers project slugs from every project file in configured order", () => {
    const expectedSlugs = Object.values(projectContentFiles)
      .sort((a, b) => a.order - b.order)
      .map((project) => project.slug);

    expect(projectSlugs).toEqual(expectedSlugs);
    expect(projects.map((project) => project.slug)).toEqual(expectedSlugs);
  });

  it("preserves project data, configured order, and optional gallery images", () => {
    const expectedProjects = Object.values(projectContentFiles)
      .sort((a, b) => a.order - b.order)
      .map(({ cover, gallery, processFlow, redesign, ...project }) => ({
        ...project,
        processFlow: prepareProcessNodes(processFlow, project.title),
        ...(redesign && {
          redesign: {
            ...redesign,
            process: {
              ...redesign.process,
              nodes: prepareProcessNodes(redesign.process.nodes, project.title),
            },
          },
        }),
        cover: { src: resolveContentImage(cover.path), alt: cover.alt },
        gallery: gallery.map(({ path, alt, ...figure }) => {
          const entries = Array.isArray(path) ? path : [path];
          const pages = entries.map((entry, index) => {
            const legacyEntry = entry && typeof entry === "object" ? entry : undefined;
            const file = legacyEntry ? legacyEntry.path : entry;
            const description = (Array.isArray(alt) ? alt[index] : undefined) ?? legacyEntry?.alt;
            const pageAlt = description !== undefined ? { alt: description } : {};
            if (typeof file !== "string" || !file.trim()) return pageAlt;
            const src = findContentImage(file);
            return src ? { ...pageAlt, src } : { ...pageAlt, pathNotFound: true };
          });
          const item = { ...figure, alt: typeof alt === "string" ? alt : figure.caption };
          return pages.length > 1 ? { ...item, pages } : { ...item, ...pages[0] };
        }),
      }));

    expect(projects).toEqual(expectedProjects);

    const imagePaths = [
      homeContent.hero.image.path,
      ...Object.values(projectContentFiles).map((project) => project.cover.path),
    ];
    for (const path of imagePaths) assertSourceAssetExists(path);
  });

  it("looks up gallery media without throwing for missing or invalid references", () => {
    const heroPath = homeContent.hero.image.path.replace(/^assets\//, "");
    expect(findContentImage(` /assets/${heroPath} `)).toBe(resolveContentImage(homeContent.hero.image.path));
    expect(findContentImage("")).toBeUndefined();
    expect(findContentImage("nonexistent-gallery-image.png")).toBeUndefined();
    expect(findContentImage("../outside.png")).toBeUndefined();
  });

  it("keeps shared page content in valid JSON content", () => {
    const heroImagePath = homeContent.hero.image.path
      .replace(/\\/g, "/")
      .replace(/^\/+/, "")
      .replace(/^assets\//, "");

    expect(homeContent.hero.image.caption).toBeTruthy();
    expect(resolveContentImage(homeContent.hero.image.path)).toBeTruthy();
    expect(normalizeContentImagePath(`/assets/${heroImagePath}`, "home")).toBe(heroImagePath);
    expect(aboutContent.background.paragraphs).toHaveLength(3);
    expect(skillsContent.groups.length).toBeGreaterThan(0);
    expect(contactContent.form.fields.message.maxLength).toBe(2000);
    expect(projectsPageContent.detail.sections.gallery.title).toBe("Gallery, CAD & drawings");
    expect(projectsPageContent.detail.sections.process.number).toBe("04");
    expect(projectsPageContent.detail.sections.outcome.number).toBe("05");
    expect(projectsPageContent.detail.sections.gallery.number).toBe("06");
  });
});
