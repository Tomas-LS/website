import { plainInlineText } from "@/lib/inline-text";
import { galleryMediaPath } from "./asset-path";
import { findContentImage, resolveContentImage } from "./image-paths";

type GalleryKind = "photo" | "cad" | "drawing" | "test" | "video";

type ProjectImage = {
  path: string;
  alt: string;
};

type GalleryPath = string | null | { path: string; alt?: string };

type ProjectGalleryItem = {
  figure: string;
  phase?: "capstone" | "redesign";
  path?: string | null | GalleryPath[];
  alt: string | string[];
  caption: string;
  backText: string;
  kind: GalleryKind;
};

export type ProcessStepNode = {
  id?: string;
  type: "step";
  title: string;
  body: string;
  next?: string;
};

export type ProcessDecisionNode = {
  id?: string;
  type: "decision";
  title: string;
  body: string;
  branches: { label: string; destination: string }[];
};

export type ProcessNode = ProcessStepNode | ProcessDecisionNode;

type ProjectRedesign = {
  reassessment: { number: string; title: string; body: string };
  process: { number: string; title: string; nodes: ProcessNode[] };
  outcomeNumber: string;
  galleryNumber: string;
  galleryTitles: { capstone: string; redesign: string };
};

export type ProjectData = {
  order: number;
  slug: string;
  title: string;
  summary: string;
  category: string;
  year: string;
  role: string;
  duration: string;
  context: string;
  tools: string[];
  cover: ProjectImage;
  metrics: { value: string; label: string }[];
  problem: string;
  requirements: string[];
  initialAssessment: string;
  humanStory: { abstract: string; detail: string };
  processFlow: ProcessNode[];
  redesign?: ProjectRedesign;
  outcome: string;
  relatedProject?: { slug: string; label: string };
  gallery: ProjectGalleryItem[];
};

type GalleryMedia = {
  src?: string;
  pathNotFound?: true;
  alt?: string;
};

export type GalleryItem = Omit<ProjectGalleryItem, "path" | "alt"> & GalleryMedia & {
  alt: string;
  pages?: GalleryMedia[];
};
export type Project = Omit<ProjectData, "cover" | "gallery"> & {
  cover: { src: string; alt: string };
  gallery: GalleryItem[];
};

const projectFiles = import.meta.glob<ProjectData>("./projects/*.json", {
  eager: true,
  import: "default",
});

const projectSlugs = new Set(Object.values(projectFiles).map(({ slug }) => slug));

export const projects: Project[] = Object.values(projectFiles)
  .sort((a, b) => a.order - b.order)
  .map((project) => {
    const processFlow = prepareProjectFlow(project.processFlow, project.title);
    const redesign = project.redesign;
    const related = project.relatedProject;
    if (
      related &&
      (related.slug === project.slug || !projectSlugs.has(related.slug) || !related.label.trim())
    ) {
      throw new Error(
        `${project.title}: relatedProject needs a label and the slug of another project.`,
      );
    }

    return {
      ...project,
      processFlow,
      ...(redesign && {
        redesign: {
          ...redesign,
          process: {
            ...redesign.process,
            nodes: prepareProjectFlow(
              redesign.process.nodes,
              `${project.title} — ${redesign.process.title}`,
            ),
          },
        },
      }),
      cover: {
        src: resolveContentImage(project.cover.path),
        alt: project.cover.alt,
      },
      gallery: project.gallery.map(({ path, alt, ...item }) => {
        const entries = Array.isArray(path) ? path : [path];
        const pages = entries.map((entry, index) =>
          resolveGalleryMedia(entry, Array.isArray(alt) ? alt[index] : undefined),
        );
        const figure = { ...item, alt: typeof alt === "string" ? alt : item.caption };
        return pages.length > 1 ? { ...figure, pages } : { ...figure, ...pages[0] };
      }),
    };
  });

function resolveGalleryMedia(entry: GalleryPath | undefined, pageAlt?: string): GalleryMedia {
  const path = galleryMediaPath(entry);
  const legacyAlt = entry && typeof entry === "object" ? entry.alt : undefined;
  const description = pageAlt ?? legacyAlt;
  const alt = typeof description === "string" ? { alt: description } : {};
  if (path == null || (typeof path === "string" && !path.trim())) return alt;
  const src = findContentImage(path);
  return src ? { ...alt, src } : { ...alt, pathNotFound: true };
}

function prepareProjectFlow(nodes: ProcessNode[], title: string): ProcessNode[] {
  const prepared = prepareProcessNodes(nodes, title);
  getProcessConnections(prepared, title);
  return prepared;
}

export type ProcessConnection = {
  source: string;
  destination: string;
  kind: "sequence" | "jump" | "branch";
  label?: string;
  branchIndex?: number;
  branchCount?: number;
};

export function slugifyProcessTitle(title: string) {
  return plainInlineText(title)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function normalizeTitleReference(title: string) {
  return slugifyProcessTitle(title);
}

export function prepareProcessNodes(nodes: ProcessNode[], projectTitle = "Project"): ProcessNode[] {
  const titleCounts = new Map<string, number>();
  const generatedIds = new Map<string, string>();

  return nodes.map((node) => {
    const normalizedTitle = normalizeTitleReference(node.title);
    const baseId = slugifyProcessTitle(node.title);
    if (!baseId) {
      throw new Error(`${projectTitle}: process node titles must generate a non-empty ID.`);
    }
    const occurrence = (titleCounts.get(normalizedTitle) ?? 0) + 1;
    titleCounts.set(normalizedTitle, occurrence);
    const id = occurrence === 1 ? baseId : `${baseId}-${occurrence}`;
    if (generatedIds.has(id)) {
      throw new Error(`${projectTitle}: generated process node ID "${id}" is ambiguous.`);
    }
    generatedIds.set(id, node.title);
    return { ...node, id };
  });
}

export function resolveProcessDestination(
  nodes: ProcessNode[],
  reference: string,
  projectTitle = "Project",
): ProcessNode {
  const trimmed = reference.trim();
  if (!trimmed) {
    throw new Error(`${projectTitle}: process destinations cannot be empty.`);
  }

  const numberedReference = /^([sd]?)(\d+)$/i.exec(trimmed);
  const idMatches = nodes.filter((node) => node.id === trimmed);
  if (numberedReference) {
    const type = numberedReference[1]?.toLowerCase() === "d" ? "decision" : "step";
    const position = Number(numberedReference[2]);
    const destination = nodes.filter((node) => node.type === type)[position - 1];
    if (destination && idMatches.some((node) => node !== destination)) {
      throw new Error(`${projectTitle}: process destination "${trimmed}" matches both an ID and a different numbered node.`);
    }
    if (destination) return destination;
    if (idMatches.length === 1) return idMatches[0]!;
    throw new Error(
      `${projectTitle}: process destination "${trimmed}" is outside the numbered ${type}s.`,
    );
  }

  if (idMatches.length === 1) return idMatches[0]!;
  if (idMatches.length > 1) {
    throw new Error(`${projectTitle}: process destination "${trimmed}" matches multiple IDs.`);
  }

  const titleGroups = new Map<string, { normalizedTitle: string; nodes: ProcessNode[] }>();
  nodes.forEach((node) => {
    const normalizedTitle = normalizeTitleReference(node.title);
    const group = titleGroups.get(normalizedTitle);
    if (group) group.nodes.push(node);
    else titleGroups.set(normalizedTitle, { normalizedTitle, nodes: [node] });
  });

  const referenceNormalized = normalizeTitleReference(trimmed);
  const exactTitleMatch = titleGroups.get(referenceNormalized);
  if (exactTitleMatch) {
    if (exactTitleMatch.nodes.length === 1) return exactTitleMatch.nodes[0]!;
  }

  const occurrenceMatch = trimmed.match(/^(.+?)[\s_-]*(\d+)$/);
  if (occurrenceMatch) {
    const baseTitle = normalizeTitleReference(occurrenceMatch[1]!);
    const occurrence = Number(occurrenceMatch[2]);
    const group = titleGroups.get(baseTitle);
    if (group && occurrence >= 1 && occurrence <= group.nodes.length) {
      return group.nodes[occurrence - 1]!;
    }
  }

  for (const [baseTitle, group] of titleGroups) {
    if (referenceNormalized === `${baseTitle}-${2}` || referenceNormalized === `${baseTitle}${2}`) {
      return group.nodes[1]!;
    }
  }

  if (exactTitleMatch) return exactTitleMatch.nodes[0]!;

  throw new Error(
    `${projectTitle}: process destination "${trimmed}" is unresolved (use an ID, title, step number, or D-prefixed decision number).`,
  );
}

export function getProcessConnections(
  nodes: ProcessNode[],
  projectTitle = "Project",
): ProcessConnection[] {
  const preparedNodes = prepareProcessNodes(nodes, projectTitle);
  const nodeIds = new Set(preparedNodes.map((node) => node.id));
  if (nodeIds.size !== preparedNodes.length) {
    throw new Error(`${projectTitle}: process node IDs must be unique.`);
  }

  const connections: ProcessConnection[] = [];
  preparedNodes.forEach((node, index) => {
    if (node.type === "step") {
      const destination = node.next !== undefined
        ? resolveProcessDestination(preparedNodes, node.next, projectTitle).id
        : preparedNodes[index + 1]?.id;
      if (destination) {
        if (!nodeIds.has(destination)) {
          throw new Error(
            `${projectTitle}: process step "${node.id}" targets missing node "${destination}".`,
          );
        }
        connections.push({
          source: node.id!,
          destination,
          kind: node.next ? "jump" : "sequence",
        });
      }
      return;
    }

    if (node.branches.length > 3) {
      throw new Error(
        `${projectTitle}: decision "${node.id}" cannot have more than three branches.`,
      );
    }

    node.branches.forEach(({ label, destination }, branchIndex) => {
      if (!label.trim()) {
        throw new Error(`${projectTitle}: branches on "${node.id}" need a label.`);
      }
      const resolvedDestination = resolveProcessDestination(
        preparedNodes,
        destination,
        projectTitle,
      );
      connections.push({
        source: node.id!,
        destination: resolvedDestination.id!,
        kind: "branch",
        label,
        branchIndex,
        branchCount: node.branches.length,
      });
    });
  });

  return connections;
}

export function getProject(slug: string) {
  return projects.find((project) => project.slug === slug);
}
