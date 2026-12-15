import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Figure } from "@/components/site/Figure";
import { HumanStory } from "@/components/site/HumanStory";
import { ProcessFlow } from "@/components/site/ProcessFlow";
import {
  getConnectorLabelPosition,
  getConnectorPath,
  getSideBranchLayout,
} from "@/components/site/process-flow-layout";
import { formatTemplate } from "@/lib/format-template";
import projectsContent from "./projects-page.json";
import {
  getProcessConnections,
  prepareProcessNodes,
  projects,
  resolveProcessDestination,
} from "./projects";
import type { GalleryItem, ProcessConnection, ProcessNode } from "./projects";

const processFixture: ProcessNode[] = [
  { type: "step", title: "Observe the task", body: "Record the user workflow." },
  { type: "step", title: "Draft a concept", body: "Create an initial design." },
  {
    type: "decision",
    title: "Is the concept ready?",
    body: "Review the concept against the task.",
    branches: [
      { label: "Revise", destination: "Draft a concept" },
      { label: "Proceed", destination: "S03" },
    ],
  },
  { type: "step", title: "Deliver the design", body: "Prepare the final design." },
];

describe("project interaction content", () => {
  it("separates overlapping side routes unless both their label and destination match", () => {
    const nodes = Array.from({ length: 11 }, (_, i): ProcessNode => ({
      id: `node-${i + 1}`,
      type: "step",
      title: `Node ${i + 1}`,
      body: "",
    }));
    const branch = (source: number, destination: number, label: string): ProcessConnection => ({
      source: `node-${source}`,
      destination: `node-${destination}`,
      kind: "branch",
      branchIndex: 2,
      label,
    });
    const shorter = branch(6, 5, "Retry");
    const longer = branch(7, 2, "Retry");
    const matching = branch(8, 2, "Retry");
    const differentLabel = branch(9, 2, "Rebuild");
    const disjoint = branch(11, 10, "Retry");
    const left = { ...matching, branchIndex: 0 };
    const { branches } = getSideBranchLayout(
      [shorter, longer, matching, differentLabel, disjoint, left],
      nodes,
    );

    expect(branches.get(shorter)).toEqual({ lane: 0, shared: false });
    expect(branches.get(longer)).toEqual({ lane: 1, shared: true });
    expect(branches.get(matching)).toEqual({ lane: 1, shared: true });
    expect(branches.get(differentLabel)?.lane).toBe(2);
    expect(branches.get(disjoint)?.lane).toBe(0);
    expect(branches.get(left)?.shared).toBe(false);
  });

  it("shows a label beside each decision even when its right branch shares a route", () => {
    const decision = (title: string): ProcessNode => ({
      type: "decision",
      title,
      body: "",
      branches: [
        { label: "Start over", destination: "Start" },
        { label: "Continue", destination: "Finish" },
        { label: "Retry", destination: "Start" },
      ],
    });
    const nodes = prepareProcessNodes([
      { type: "step", title: "Start", body: "" },
      decision("First decision"),
      decision("Second decision"),
      { type: "step", title: "Finish", body: "" },
    ]);

    render(<ProcessFlow number="04" title="Process" nodes={nodes} projectTitle="Example" />);

    expect(screen.getAllByText("Retry", { selector: "[data-branch-label] tspan" })).toHaveLength(2);
  });

  it("preserves authored line breaks in SVG branch labels", () => {
    const nodes = prepareProcessNodes([
      { type: "step", title: "Start", body: "" },
      {
        type: "decision",
        title: "Is it ready?",
        body: "",
        branches: [
          { label: "Revise\nthen retry", destination: "Start" },
          { label: "Ready\n\n[*to finish*](/projects/example)", destination: "Finish" },
        ],
      },
      { type: "step", title: "Finish", body: "" },
    ]);

    const { container } = render(
      <ProcessFlow number="04" title="Process" nodes={nodes} projectTitle="Example" />,
    );
    const labels = [...container.querySelectorAll("[data-branch-label]")];
    expect(labels.map((label) => Array.from(label.children, (line) => line.textContent))).toEqual([
      ["Revise", "then retry"],
      ["Ready", "", "to finish"],
    ]);
    expect(screen.getByRole("link", { name: "to finish" })).toHaveAttribute(
      "href",
      `${import.meta.env.BASE_URL}projects/example`,
    );
    expect(labels[1]?.querySelector("a tspan")).toHaveAttribute("font-weight", "bold");
  });

  it("configures story copy, process nodes, and gallery back text for every project", () => {
    expect(projects.length).toBeGreaterThan(0);
    const storyAbstracts = new Set(projects.map((project) => project.humanStory.abstract));
    const storyDetails = new Set(projects.map((project) => project.humanStory.detail));
    expect(storyAbstracts.size).toBe(projects.length);
    expect(storyDetails.size).toBe(projects.length);
    for (const project of projects) {
      expect(project.humanStory.abstract).toBeTruthy();
      expect(project.humanStory.detail).toBeTruthy();
      expect(project.processFlow.length).toBeGreaterThan(0);
      for (const node of project.processFlow) {
        expect(node.title).toBeTruthy();
        if (node.type === "step") expect(node.body).toBeTruthy();
      }
      expect(project.gallery.length).toBeGreaterThan(0);
      for (const item of project.gallery) {
        expect(item.alt).toBeTruthy();
        expect(item.caption).toBeTruthy();
        expect(item.backText).toBeTruthy();
      }
    }
  });

  it("builds ordered paths and validates decision branches and backward loops", () => {
    const preparedFixture = prepareProcessNodes(processFixture);
    const connections = getProcessConnections(preparedFixture);
    const decisionIndex = preparedFixture.findIndex((node) => node.type === "decision");
    const decision = preparedFixture[decisionIndex]!;
    if (decision.type !== "decision") throw new Error("Fixture requires a decision node.");
    const forwardBranch = decision.branches.find(
      (branch) =>
        preparedFixture.findIndex(
          (node) => node.id === resolveProcessDestination(preparedFixture, branch.destination).id,
        ) > decisionIndex,
    )!;
    const backwardBranch = decision.branches.find(
      (branch) =>
        preparedFixture.findIndex(
          (node) => node.id === resolveProcessDestination(preparedFixture, branch.destination).id,
        ) < decisionIndex,
    )!;
    const forwardConnection = connections.find(
      (connection) => connection.source === decision.id && connection.label === forwardBranch.label,
    )!;
    const backwardConnection = connections.find(
      (connection) =>
        connection.source === decision.id && connection.label === backwardBranch.label,
    )!;
    const forwardDestinationIndex = preparedFixture.findIndex(
      (node) =>
        node.id === resolveProcessDestination(preparedFixture, forwardBranch.destination).id,
    );
    const backwardDestinationIndex = preparedFixture.findIndex(
      (node) =>
        node.id === resolveProcessDestination(preparedFixture, backwardBranch.destination).id,
    );

    expect(connections).toContainEqual({
      source: preparedFixture[decisionIndex - 1]!.id,
      destination: decision.id,
      kind: "sequence",
    });
    expect(forwardConnection).toEqual({
      source: decision.id,
      destination: resolveProcessDestination(preparedFixture, forwardBranch.destination).id,
      kind: "branch",
      label: forwardBranch.label,
      branchIndex: decision.branches.indexOf(forwardBranch),
      branchCount: decision.branches.length,
    });
    expect(backwardConnection).toEqual({
      source: decision.id,
      destination: resolveProcessDestination(preparedFixture, backwardBranch.destination).id,
      kind: "branch",
      label: backwardBranch.label,
      branchIndex: decision.branches.indexOf(backwardBranch),
      branchCount: decision.branches.length,
    });
    expect(
      getConnectorPath({
        connection: backwardConnection,
        sourceNode: decision,
        position: {
          top: 100,
          bottom: 200,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 150,
        },
        destinationPosition: {
          top: 0,
          bottom: 40,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 20,
        },
        sourceIndex: decisionIndex,
        destinationIndex: backwardDestinationIndex,
        lane: 0,
      }),
    ).toBe("M 100 150 H 12 V 20 H 100");
    expect(
      getConnectorPath({
        connection: forwardConnection,
        sourceNode: decision,
        position: {
          top: 100,
          bottom: 200,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 150,
        },
        destinationPosition: {
          top: 240,
          bottom: 280,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 260,
        },
        sourceIndex: decisionIndex,
        destinationIndex: forwardDestinationIndex,
        lane: 1,
      }),
    ).toBe("M 200 200 V 232");
    expect(
      getConnectorLabelPosition({
        connection: forwardConnection,
        sourceNode: decision,
        position: {
          top: 100,
          bottom: 200,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 150,
        },
        destinationPosition: {
          top: 240,
          bottom: 280,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 260,
        },
      }),
    ).toEqual({ x: 208, y: 218, anchor: "start", rotate: 0 });
    expect(
      getConnectorLabelPosition({
        connection: backwardConnection,
        sourceNode: decision,
        position: {
          top: 100,
          bottom: 200,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 150,
        },
        destinationPosition: {
          top: 0,
          bottom: 40,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 20,
        },
      }),
    ).toEqual({ x: 12, y: 138, anchor: "start", rotate: -90 });

    const bottomBranch = forwardConnection;
    expect(
      getConnectorPath({
        connection: bottomBranch,
        sourceNode: decision,
        position: {
          top: 100,
          bottom: 200,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 150,
        },
        destinationPosition: {
          top: 0,
          bottom: 40,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 20,
        },
        sourceIndex: decisionIndex,
        destinationIndex: backwardDestinationIndex,
        lane: 0,
      }),
    ).toBe("M 200 200 V 216 H 84 V 20 H 100");
    expect(
      getConnectorPath({
        connection: bottomBranch,
        sourceNode: decision,
        position: {
          top: 100,
          bottom: 200,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 150,
        },
        destinationPosition: {
          top: 340,
          bottom: 380,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 360,
        },
        sourceIndex: decisionIndex,
        destinationIndex: decisionIndex + 2,
        lane: 0,
      }),
    ).toBe("M 200 200 V 216 H 84 V 360 H 100");
    const rightBranchConnection = {
      ...forwardConnection,
      branchIndex: 2,
      label: "Alternate",
    };
    expect(
      getConnectorPath({
        connection: rightBranchConnection,
        sourceNode: decision,
        position: {
          top: 100,
          bottom: 200,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 150,
        },
        destinationPosition: {
          top: 240,
          bottom: 280,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 260,
        },
        sourceIndex: decisionIndex,
        destinationIndex: forwardDestinationIndex,
        lane: 2,
      }),
    ).toBe("M 300 150 H 348 V 260 H 316 H 300");
    expect(
      getConnectorLabelPosition({
        connection: rightBranchConnection,
        sourceNode: decision,
        position: {
          top: 100,
          bottom: 200,
          left: 100,
          right: 300,
          centerX: 200,
          centerY: 150,
        },
        destinationPosition: {
          top: 240,
          bottom: 280,
          left: 100,
          right: 320,
          centerX: 210,
          centerY: 260,
        },
        lane: 2,
      }),
    ).toEqual({ x: 368, y: 138, anchor: "start", rotate: -90 });

    const duplicateFixture = prepareProcessNodes([
      { type: "step", title: "Testing", body: "First." },
      { type: "step", title: "Testing", body: "Second." },
      { type: "step", title: "Testing", body: "Third." },
    ]);
    expect(resolveProcessDestination(duplicateFixture, "Testing").id).toBe("testing");
    expect(resolveProcessDestination(duplicateFixture, "testing").id).toBe("testing");
    expect(resolveProcessDestination(duplicateFixture, "Testing 2").id).toBe("testing-2");
    expect(resolveProcessDestination(duplicateFixture, "Testing2").id).toBe("testing-2");
    expect(resolveProcessDestination(duplicateFixture, "testing-3").id).toBe("testing-3");
    expect(resolveProcessDestination(duplicateFixture, "testing_2").id).toBe("testing-2");
    expect(resolveProcessDestination(duplicateFixture, "2").id).toBe("testing-2");
    expect(resolveProcessDestination(duplicateFixture, "testing-2").id).toBe("testing-2");
    expect(resolveProcessDestination(duplicateFixture, "02").id).toBe("testing-2");

    const tooManyBranches: ProcessNode[] = [
      {
        id: "choice",
        type: "decision",
        title: "Choose a route",
        body: "Select one route.",
        branches: Array.from({ length: 4 }, (_, index) => ({
          label: `Route ${index + 1}`,
          destination: "finish",
        })),
      },
      { id: "finish", type: "step", title: "Finish", body: "" },
    ];
    expect(() => getProcessConnections(tooManyBranches)).toThrow(/more than three branches/);
    const missingDestination: ProcessNode[] = [
      {
        id: "choice",
        type: "decision",
        title: "Choose a route",
        body: "Select one route.",
        branches: [{ label: "Continue", destination: "missing-node" }],
      },
    ];
    expect(() => getProcessConnections(missingDestination)).toThrow(/unresolved|missing node/);
  });

  it("renders configured decision shapes and labels outgoing branch arrows", () => {
    const projectTitle = "Example project";
    const processLabels = projectsContent.detail.interactionLabels.process;
    const preparedFixture = prepareProcessNodes(processFixture);
    const decision = preparedFixture.find((node) => node.type === "decision")!;
    if (decision.type !== "decision") throw new Error("Fixture requires a decision node.");
    const [backwardBranch, forwardBranch] = decision.branches;
    const backwardDestination = preparedFixture.find(
      (node) =>
        node.id ===
        resolveProcessDestination(preparedFixture, backwardBranch?.destination ?? "").id,
    )!;
    render(
      <ProcessFlow
        number="04"
        title="Design and fabrication process"
        nodes={preparedFixture}
        projectTitle={projectTitle}
      />,
    );

    expect(
      screen.getByRole("group", {
        name: formatTemplate(processLabels.sectionAccessibleLabel, {
          projectTitle,
        }),
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(decision.title).closest("[data-shape]")).toHaveAttribute(
      "data-shape",
      "hexagon",
    );
    expect(
      screen.getByRole("group", {
        name: formatTemplate(processLabels.decisionAccessibleLabel, {
          title: decision.title,
        }),
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(processLabels.decision)).toBeInTheDocument();
    expect(
      screen.getByRole("button", {
        name: formatTemplate(processLabels.stepExpandAccessibleLabel, {
          number: "03",
          title: resolveProcessDestination(preparedFixture, "S03").title,
        }),
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("list", { name: processLabels.decisionBranchesAccessibleLabel }),
    ).toHaveTextContent(
      formatTemplate(processLabels.branchDestinationTemplate, {
        label: backwardBranch!.label,
        destination: backwardDestination.title,
      }),
    );
    expect(
      screen
        .getByText(forwardBranch!.label, { selector: "[data-branch-label] tspan" })
        .closest("[data-connector-label]"),
    ).toHaveAttribute("data-connector-label", forwardBranch!.label);
    expect(
      screen
        .getByText(backwardBranch!.label, { selector: "[data-branch-label] tspan" })
        .closest("[data-connector-label]"),
    ).toHaveAttribute("data-connector-label", backwardBranch!.label);
  });

  it("resolves step and decision references independently as nodes are reordered", () => {
    const nodes = prepareProcessNodes([
      ...processFixture,
      { type: "decision", title: "Final review", body: "", branches: [] },
    ]);
    for (const reference of ["3", "03", "S3", "S03", "s3", "s03"]) {
      expect(resolveProcessDestination(nodes, reference).id).toBe("deliver-the-design");
    }
    for (const reference of ["D2", "D02", "d2", "d02"]) {
      expect(resolveProcessDestination(nodes, reference).id).toBe("final-review");
    }
    const reversed = [...nodes].reverse();
    expect(resolveProcessDestination(reversed, "D1").id).toBe("final-review");
    expect(resolveProcessDestination(reversed, "S1").id).toBe("deliver-the-design");
    expect(() => resolveProcessDestination(nodes, "4")).toThrow(/outside the numbered steps/);
    expect(() => resolveProcessDestination(nodes, "D3")).toThrow(/outside the numbered decisions/);
  });

  it("keeps only one process step expanded and allows it to collapse", () => {
    const labels = projectsContent.detail.interactionLabels.process;
    const nodes: ProcessNode[] = [
      {
        id: "first",
        type: "step",
        title: "First step",
        body: "First explanation. [Related project](/projects/example)",
      },
      { id: "second", type: "step", title: "Second step", body: "Second explanation." },
    ];
    render(
      <ProcessFlow
        number="04"
        title="Design and fabrication process"
        nodes={nodes}
        projectTitle="Test project"
      />,
    );

    const first = screen.getByRole("button", {
      name: formatTemplate(labels.stepExpandAccessibleLabel, { number: "01", title: "First step" }),
    });
    const second = screen.getByRole("button", {
      name: formatTemplate(labels.stepExpandAccessibleLabel, {
        number: "02",
        title: "Second step",
      }),
    });
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(first.querySelector(".process-caret-control")).toHaveAttribute("data-enabled", "true");
    fireEvent.click(first);
    expect(first).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("link", { name: "Related project" })).toHaveAttribute(
      "href",
      `${import.meta.env.BASE_URL}projects/example`,
    );
    expect(
      screen.getByRole("button", {
        name: formatTemplate(labels.stepCollapseAccessibleLabel, {
          number: "01",
          title: "First step",
        }),
      }),
    ).toBeInTheDocument();
    expect(second).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(second);
    expect(first).toHaveAttribute("aria-expanded", "false");
    expect(second).toHaveAttribute("aria-expanded", "true");

    fireEvent.click(second);
    expect(second).toHaveAttribute("aria-expanded", "false");
  });

  it("keeps matching step titles in the capstone and redesign charts independent", () => {
    const nodes = prepareProcessNodes([{ type: "step", title: "Check fit", body: "Check the mount." }]);
    render(
      <>
        <ProcessFlow number="04" title="Design and fabrication process" nodes={nodes} projectTitle="Mount" />
        <ProcessFlow
          number="06"
          title="Redesign and refabrication process"
          nodes={nodes}
          projectTitle="Mount"
          scope="redesign"
        />
      </>,
    );

    const [capstone, redesign] = screen.getAllByRole("button", { name: /Expand step 01: Check fit/ });
    expect(capstone?.getAttribute("aria-controls")).not.toBe(redesign?.getAttribute("aria-controls"));
    fireEvent.click(redesign!);
    expect(redesign).toHaveAttribute("aria-expanded", "true");
    expect(capstone).toHaveAttribute("aria-expanded", "false");
  });

  it("expands and collapses the human story without replacing its abstract", () => {
    const labels = projectsContent.detail.interactionLabels.humanStory;
    const readMoreLabel = formatTemplate(labels.readMoreAccessibleLabel, {
      title: "The Human Story",
    });
    const readLessLabel = formatTemplate(labels.readLessAccessibleLabel, {
      title: "The Human Story",
    });
    render(
      <HumanStory
        number="00"
        title="The Human Story"
        story={{ abstract: "The abstract stays visible.", detail: "More context appears here." }}
      />,
    );

    const toggle = screen.getByRole("button", { name: readMoreLabel });
    expect(screen.getByText("The abstract stays visible.")).toBeInTheDocument();
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.getByText("The abstract stays visible.").compareDocumentPosition(toggle) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(toggle);
    const readLess = screen.getByRole("button", { name: readLessLabel });
    expect(readLess).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("More context appears here.")).toBeInTheDocument();
    expect(
      screen.getByText("More context appears here.").compareDocumentPosition(readLess) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    fireEvent.click(readLess);
    expect(screen.getByRole("button", { name: readMoreLabel })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByText("The abstract stays visible.")).toBeInTheDocument();
  });

  it("flips gallery images to their configured text while keeping the caption", () => {
    const labels = projectsContent.detail.interactionLabels.gallery;
    const item: GalleryItem = {
      figure: "01",
      src: "/image.jpg",
      alt: "A prototype on a table",
      caption: "Prototype overview",
      backText: "This prototype was tested with users.",
      kind: "photo",
    };
    render(<Figure item={item} />);

    const cardLabel = formatTemplate(labels.showDetailsAccessibleLabelTemplate, {
      figurePrefix: projectsContent.card.figurePrefix,
      figure: item.figure,
      caption: item.caption,
      alt: item.alt,
    });
    const imageLabel = formatTemplate(labels.showImageAccessibleLabelTemplate, {
      figurePrefix: projectsContent.card.figurePrefix,
      figure: item.figure,
      caption: item.caption,
    });
    const card = screen.getByRole("button", { name: cardLabel });
    const image = screen.getByRole("img", { name: item.alt });
    const requestFullscreen = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(image, "requestFullscreen", { value: requestFullscreen });
    const fullscreenButton = screen.getByRole("button", { name: labels.viewImageFullscreen });
    expect(image.closest(".figure-flip-face")).toContainElement(fullscreenButton);
    fireEvent.click(fullscreenButton);
    expect(requestFullscreen).toHaveBeenCalledOnce();
    const exitFullscreen = vi.fn().mockResolvedValue(undefined);
    Object.defineProperties(document, {
      fullscreenElement: { configurable: true, value: image },
      exitFullscreen: { configurable: true, value: exitFullscreen },
    });
    try {
      fireEvent.click(image);
      expect(exitFullscreen).toHaveBeenCalledOnce();
    } finally {
      Reflect.deleteProperty(document, "fullscreenElement");
      Reflect.deleteProperty(document, "exitFullscreen");
    }
    expect(card).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByText(labels.flipForDetails).closest(".figure-flip-face")).toHaveAttribute(
      "aria-hidden",
      "false",
    );
    expect(screen.getByText(labels.flipBack).closest(".figure-flip-back")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.getByText(item.backText).closest(".figure-flip-back")).toHaveAttribute(
      "aria-hidden",
      "true",
    );
    expect(screen.getByText(labels.flipForDetails)).toBeInTheDocument();
    expect(screen.getByText(labels.tapForDetails)).toBeInTheDocument();
    expect(screen.getByText("Prototype overview")).toBeInTheDocument();
    fireEvent.click(image);
    const flippedCard = screen.getByRole("button", { name: imageLabel });
    expect(screen.queryByRole("button", { name: labels.viewImageFullscreen })).toBeNull();
    expect(fullscreenButton).toBeDisabled();
    expect(flippedCard).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(labels.flipBack)).toBeInTheDocument();
    expect(screen.getByText(labels.tapToReturn)).toBeInTheDocument();
    expect(screen.getByText("This prototype was tested with users.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: labels.nextDetailsPage })).toBeNull();
    const columns = screen.getByText(item.backText);
    Object.defineProperties(columns, {
      clientWidth: { value: 200 },
      scrollWidth: { value: 400 },
    });
    fireEvent.resize(window);
    fireEvent.click(screen.getByRole("button", { name: labels.nextDetailsPage }));
    expect(columns).toHaveStyle({ transform: "translateX(-100%)" });
    expect(flippedCard).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: labels.previousDetailsPage }));
    expect(columns).toHaveStyle({ transform: "translateX(-0%)" });
    fireEvent.click(screen.getByText(item.backText));
    expect(screen.getByRole("button", { name: cardLabel })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("pages through a figure without flipping it or losing the selected page", () => {
    const { container } = render(
      <Figure
        item={{
          figure: "04",
          alt: "Capstone mount views",
          caption: "Capstone mount views",
          backText: "CAD views of the original mount.",
          kind: "cad",
          pages: [
            { src: "/lowered.png", alt: "Support lowered" },
            { pathNotFound: true, alt: "Support raised" },
            { src: "/joystick.png", alt: "Joystick on the support" },
          ],
        }}
      />,
    );
    const next = () => screen.getByRole("button", { name: "Next image" });
    const previous = () => screen.getByRole("button", { name: "Previous image" });
    const dots = container.querySelector("[data-gallery-image-dots]")!;
    const currentDot = () => [...dots.children].findIndex((dot) => dot.hasAttribute("data-current"));
    const joystickPreview = container.querySelector('img[src="/joystick.png"]');

    expect(screen.queryByRole("button", { name: "Previous image" })).toBeNull();
    expect(joystickPreview).toHaveAttribute("loading", "eager");
    expect(joystickPreview).toHaveAttribute("aria-hidden", "true");
    expect(currentDot()).toBe(0);
    fireEvent.click(next());
    expect(screen.getByRole("img", { name: "Image path not found: Support raised" })).toBeVisible();
    expect(currentDot()).toBe(1);
    next().focus();
    fireEvent.click(next());
    expect(screen.queryByRole("button", { name: "Next image" })).toBeNull();
    expect(previous()).toHaveFocus();
    expect(currentDot()).toBe(2);
    const image = screen.getByRole("img", { name: "Joystick on the support" });
    expect(image).toBe(joystickPreview);

    fireEvent.click(screen.getByRole("button", { name: /^Show details/ }));
    expect(screen.getByText("CAD views of the original mount.")).toBeVisible();
    expect(screen.queryByRole("button", { name: "Previous image" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /^Show image/ }));
    expect(screen.getByRole("img", { name: "Joystick on the support" })).toBeVisible();
    expect(currentDot()).toBe(2);
    fireEvent.click(screen.getByRole("button", { name: "Go to image 1 of 3" }));
    expect(screen.getByRole("img", { name: "Support lowered" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Go to image 1 of 3" })).toHaveAttribute("aria-current", "true");
    expect(currentDot()).toBe(0);
  });

  it("uses the same carousel page inside and outside the fullscreen image viewer", () => {
    const { container } = render(
      <Figure
        item={{
          figure: "04",
          alt: "Capstone mount",
          caption: "Capstone mount",
          backText: "CAD views of the original mount.",
          kind: "cad",
          pages: [
            { src: "/first.png", alt: "First view" },
            { pathNotFound: true, alt: "Second view" },
            { src: "/third.png", alt: "Third view" },
          ],
        }}
      />,
    );
    const dialog = container.querySelector("dialog")!;
    const viewer = dialog.querySelector("div")!;
    const requestFullscreen = vi.fn().mockResolvedValue(undefined);
    Object.defineProperties(dialog, {
      showModal: { value: () => { dialog.open = true; } },
      close: { value: () => { dialog.open = false; } },
    });
    Object.defineProperty(viewer, "requestFullscreen", { value: requestFullscreen });
    fireEvent.click(screen.getByRole("button", { name: /View image full screen/i }));
    expect(dialog.open).toBe(true);
    expect(requestFullscreen).toHaveBeenCalledOnce();

    const fullscreen = within(dialog);
    expect(fullscreen.getByRole("img", { name: "First view" })).toBeVisible();
    expect(fullscreen.queryByRole("button", { name: "Previous image" })).toBeNull();
    fireEvent.click(fullscreen.getByRole("button", { name: "Next image" }));
    expect(fullscreen.getByRole("img", { name: "Image path not found: Second view" })).toBeVisible();
    fireEvent.keyDown(viewer, { key: "ArrowRight" });
    expect(fullscreen.getByRole("img", { name: "Third view" })).toBeVisible();
    expect(fullscreen.queryByRole("button", { name: "Next image" })).toBeNull();
    fireEvent.keyDown(viewer, { key: "ArrowLeft" });
    expect(fullscreen.getByRole("img", { name: "Image path not found: Second view" })).toBeVisible();
    fireEvent(viewer, new Event("fullscreenchange"));
    expect(dialog.open).toBe(false);
    expect(screen.getByRole("button", { name: "Go to image 2 of 3" })).toHaveAttribute("aria-current", "true");
  });

  it("keeps the current gallery image visible while the requested image decodes", async () => {
    const { container } = render(
      <Figure
        item={{
          figure: "04",
          alt: "Capstone mount",
          caption: "Capstone mount",
          backText: "CAD views of the original mount.",
          kind: "cad",
          pages: [
            { src: "/first.png", alt: "First view" },
            { src: "/second.png", alt: "Second view" },
          ],
        }}
      />,
    );
    let finishDecode!: () => void;
    const deferred = new Promise<void>((resolve) => { finishDecode = resolve; });
    const decode = vi.fn(() => deferred);
    Object.defineProperty(container.querySelector('img[src="/second.png"]'), "decode", { value: decode });
    fireEvent.click(screen.getByRole("button", { name: "Go to image 2 of 2" }));

    expect(decode).toHaveBeenCalledOnce();
    expect(screen.getByRole("img", { name: "First view" })).toBeVisible();
    expect(screen.queryByRole("img", { name: "Second view" })).not.toBeInTheDocument();

    await act(async () => finishDecode());
    expect(screen.getByRole("img", { name: "Second view" })).toBeVisible();
  });

  it("keeps styled links in gallery copy separate from the card flip", () => {
    const { container } = render(
      <Figure
        item={{
          figure: "08",
          alt: "Expo display",
          caption: "Expo display",
          backText: "See the [*___~companion project~___*](/projects/example).",
          kind: "photo",
        }}
      />,
    );
    expect(screen.queryByRole("link")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /^Show details/ }));
    const link = screen.getByRole("link", { name: "companion project" });
    expect(link).toHaveAttribute("href", `${import.meta.env.BASE_URL}projects/example`);
    const text = link.querySelector("strong u em s")!;
    expect(text).toHaveTextContent("companion project");
    link.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(text);
    expect(container.querySelector(".figure-flip")).toHaveAttribute("data-flipped", "true");
  });

  it("keeps video playback separate from the gallery flip button", () => {
    const { container } = render(
      <Figure
        item={{
          figure: "03",
          src: "/fabrication.mp4",
          alt: "Waterjet cutting the tray",
          caption: "Waterjet cutting",
          backText: "The waterjet cuts the acrylic.",
          kind: "video",
        }}
      />,
    );
    const video = container.querySelector("video")!;
    const pause = vi.spyOn(video, "pause").mockImplementation(() => {});
    const flip = screen.getByRole("button", { name: /Show details/ });
    expect(flip).toHaveTextContent("Click here to flip");
    expect(video.closest(".figure-flip-face")).toContainElement(flip);
    expect(video).not.toHaveAttribute("controls");
    expect(screen.getByRole("button", { name: /Play video: Waterjet cutting/ })).toBeVisible();
    expect(flip).not.toContainElement(video);
    expect(video.closest(".figure-flip")).toContainElement(flip);
    expect(video).toHaveClass("object-cover");
    fireEvent.play(video);
    expect(video).toHaveAttribute("controls");
    expect(flip).toHaveClass("opacity-0");
    expect(flip).toBeDisabled();
    expect(flip).toHaveClass("-translate-y-14");
    expect(screen.queryByRole("button", { name: /Play video:/ })).not.toBeInTheDocument();
    expect(video).toHaveClass("object-contain");
    fireEvent.pause(video);
    expect(flip).not.toHaveClass("opacity-0");
    expect(flip).toBeEnabled();
    expect(video).toHaveClass("object-cover");
    fireEvent.play(video);
    fireEvent.ended(video);
    expect(video).toHaveClass("object-cover");
    fireEvent.click(video);
    expect(flip).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(flip);
    expect(pause).toHaveBeenCalledOnce();
    expect(video).not.toHaveAttribute("controls");
    expect(screen.getByText("The waterjet cuts the acrylic.").closest(".figure-flip-back"))
      .toHaveAttribute("aria-hidden", "false");
    fireEvent.click(screen.getByRole("button", { name: /Show video/ }));
    expect(video).toHaveAttribute("controls");
    vi.useFakeTimers();
    try {
      fireEvent.play(video);
      act(() => vi.advanceTimersByTime(3000));
      expect(video).not.toHaveAttribute("controls");
      expect(screen.queryByRole("button", { name: /Play video:/ })).toBeNull();
      fireEvent.pause(video);
      fireEvent.pointerMove(video);
      act(() => vi.advanceTimersByTime(3000));
      expect(video).not.toHaveAttribute("controls");
      expect(flip).not.toHaveClass("-translate-y-14");
      expect(screen.getByRole("button", { name: /Play video:/ })).toBeVisible();
      fireEvent.pointerMove(video);
      expect(video).toHaveAttribute("controls");
      expect(flip).toHaveClass("-translate-y-14");
    } finally {
      vi.useRealTimers();
    }
  });

  it.each([
    ["Image coming soon", {}],
    ["Image path not found", { pathNotFound: true as const }],
  ])("flips a gallery placeholder labelled %s to its configured back text", (message, state) => {
    render(
      <Figure
        item={{
          figure: "02",
          alt: "CAD drawing placeholder",
          caption: "Assembly drawing",
          backText: "The assembly drawing will be added later.",
          kind: "cad",
          ...state,
        }}
      />,
    );

    const card = screen.getByRole("button", { name: /Show details for Fig\. 02/ });
    expect(screen.getByRole("img", { name: `${message}: CAD drawing placeholder` })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /view image full screen/i })).toBeNull();
    fireEvent.click(card);
    expect(screen.getByText("The assembly drawing will be added later.")).toBeInTheDocument();
  });

  it.each(["photo", "video"] as const)("replaces a failed %s with a flippable status card", (kind) => {
    const { container } = render(
      <Figure
        item={{
          figure: "02",
          src: "/unavailable",
          alt: "Assembly detail",
          caption: "Assembly detail",
          backText: "The media shows the assembly.",
          kind,
        }}
      />,
    );
    const media = container.querySelector(kind === "video" ? "video" : "img")!;
    if (kind === "video") fireEvent.play(media);
    fireEvent.error(media);
    const label = kind === "video" ? "Video could not load" : "Image could not load";
    expect(screen.getByRole("img", { name: `${label}: Assembly detail` })).toBeVisible();
    expect(screen.queryByRole("button", { name: /Play video|View image full screen/i })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Show details for Fig\. 02/ }));
    expect(screen.getByText("The media shows the assembly.")).toBeInTheDocument();
  });
});
