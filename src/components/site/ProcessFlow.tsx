import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { ChevronDown } from "lucide-react";

import { renderInlineCopy, resolveInlineHref } from "@/components/site/inline-copy";
import projectsContent from "@/content/projects-page.json";
import type { ProcessConnection, ProcessNode } from "@/content/projects";
import { getProcessConnections } from "@/content/projects";
import { formatTemplate } from "@/lib/format-template";
import { parseInlineText, plainInlineText, sliceInlineText, type InlineTextRun } from "@/lib/inline-text";
import {
  getConnectorLabelPosition,
  getConnectorPath,
  getSideBranchLayout,
  sideBranchLabelOffset,
  splitBranchLabel,
  type ProcessNodePosition,
} from "./process-flow-layout";

type ProcessFlowProps = {
  number: string;
  title: string;
  nodes: ProcessNode[];
  projectTitle: string;
  scope?: string;
};

function nodeAnchor(id: string, scope?: string) {
  return `process-node-${scope ? `${scope}-` : ""}${encodeURIComponent(id)}`;
}

const processLabels = projectsContent.detail.interactionLabels.process;
const branchLabelLineSpacing = 18;
const branchDashLength = 4;
const branchDashGap = 3;

function renderSvgRuns(runs: InlineTextRun[], links: boolean): ReactNode {
  return runs.map(({ text, styles, link }, index) => {
    const label = link ? renderSvgRuns(link.label, false) : text;
    if (!link && styles.length === 0) return label;

    const decoration = [styles.includes("underline") && "underline", styles.includes("strike") && "line-through"]
      .filter(Boolean)
      .join(" ");
    return (
      <tspan
        key={index}
        fontWeight={styles.includes("bold") ? "bold" : undefined}
        fontStyle={styles.includes("italic") ? "italic" : undefined}
        textDecoration={decoration || undefined}
      >
        {link && links ? (
          <a
            href={resolveInlineHref(link.href)}
            className="pointer-events-auto cursor-pointer fill-primary underline"
          >
            {label}
          </a>
        ) : label}
      </tspan>
    );
  });
}

function FlowConnectorLabel({
  label,
  labelPosition,
  availableLength,
}: {
  label: string;
  labelPosition: NonNullable<ReturnType<typeof getConnectorLabelPosition>>;
  availableLength: number;
}) {
  const sideLabel = Boolean(labelPosition.rotate);
  const labelMeasureRef = useRef<SVGTextElement>(null);
  const [labelLength, setLabelLength] = useState(0);

  useEffect(() => {
    const text = labelMeasureRef.current;
    if (!text?.getComputedTextLength) return;

    let active = true;
    const measure = () => {
      if (active) setLabelLength(text.getComputedTextLength());
    };
    measure();
    void document.fonts?.ready.then(measure);
    return () => {
      active = false;
    };
  }, [label, sideLabel]);

  const runs = parseInlineText(label);
  const text = runs.map((run) => run.text).join("");
  const authoredLines = text.split(/\r\n?|\n/);
  const labelLines =
    authoredLines.length === 1 && sideLabel && labelLength > Math.max(0, availableLength)
      ? splitBranchLabel(text)
      : authoredLines;
  let lineOffset = 0;
  const firstLineOffset = ((1 - labelLines.length) * branchLabelLineSpacing) / 2;

  return (
    <g
      data-connector-label={label}
      fontSize="12"
      fontFamily="var(--font-mono)"
      aria-hidden={runs.every((run) => !run.link)}
    >
      {sideLabel && (
        <text ref={labelMeasureRef} visibility="hidden" aria-hidden="true">
          {renderSvgRuns(runs, false)}
        </text>
      )}
      <text
        x={labelPosition.x}
        y={labelPosition.y}
        textAnchor={labelPosition.anchor}
        dominantBaseline="middle"
        transform={
          labelPosition.rotate
            ? `rotate(${labelPosition.rotate} ${labelPosition.x} ${labelPosition.y})`
            : undefined
        }
        fill="var(--color-foreground)"
        stroke="var(--color-card)"
        strokeWidth="5"
        strokeLinejoin="round"
        paintOrder="stroke"
        data-branch-label
      >
        {labelLines.map((line, index) => {
          const start = text.indexOf(line, lineOffset);
          lineOffset = start + line.length;
          return (
            <tspan
              key={index}
              x={labelPosition.x}
              y={labelPosition.y + firstLineOffset + index * branchLabelLineSpacing}
            >
              {renderSvgRuns(sliceInlineText(runs, start, lineOffset), true)}
            </tspan>
          );
        })}
      </text>
    </g>
  );
}

function StepNode({
  node,
  number,
  isOpen,
  detailsId,
  onToggle,
}: {
  node: Extract<ProcessNode, { type: "step" }>;
  number: string;
  isOpen: boolean;
  detailsId: string;
  onToggle: () => void;
}) {
  const expandLabel = formatTemplate(processLabels.stepExpandAccessibleLabel, {
    number,
    title: node.title,
  });
  const collapseLabel = formatTemplate(processLabels.stepCollapseAccessibleLabel, {
    number,
    title: node.title,
  });

  return (
    <div className="overflow-hidden rounded-md border bg-card shadow-card">
      <button
        type="button"
        className="process-step-toggle flex min-h-16 w-full items-center gap-4 p-4 text-left sm:p-5"
        aria-label={isOpen ? collapseLabel : expandLabel}
        aria-expanded={isOpen}
        aria-controls={detailsId}
        onClick={onToggle}
      >
        <span className="font-mono text-sm text-accent">
          {renderInlineCopy(number, { links: false })}
        </span>
        <span className="min-w-0 flex-1 wrap-anywhere font-display text-base font-semibold text-foreground sm:text-lg">
          {renderInlineCopy(node.title, { links: false })}
        </span>
        <span
          className="process-caret-control"
          data-enabled={processLabels.stepCaret.enabled}
          style={
            {
              "--process-caret-box-size": `${processLabels.stepCaret.boxSize}px`,
              "--process-caret-size": `${processLabels.stepCaret.caretSize}px`,
              "--process-caret-stroke-width": processLabels.stepCaret.caretStrokeWidth,
              "--process-caret-border-radius": `${processLabels.stepCaret.borderRadius}px`,
            } as CSSProperties
          }
          aria-hidden
        >
          <ChevronDown
            className={`process-caret ${isOpen ? "process-caret-open" : ""}`}
            style={{ width: "var(--process-caret-size)", height: "var(--process-caret-size)" }}
            strokeWidth={processLabels.stepCaret.caretStrokeWidth}
            aria-hidden
          />
        </span>
      </button>
      <div
        id={detailsId}
        className="process-disclosure"
        data-open={isOpen}
        aria-hidden={!isOpen}
        inert={!isOpen}
      >
        <div className="min-h-0 overflow-hidden">
          <p className="border-t px-4 py-4 text-sm leading-relaxed text-muted-foreground sm:px-5">
            {renderInlineCopy(node.body)}
          </p>
        </div>
      </div>
    </div>
  );
}

function DecisionNode({
  node,
  branches,
  nodeTitles,
}: {
  node: Extract<ProcessNode, { type: "decision" }>;
  branches: ProcessConnection[];
  nodeTitles: Map<string, string>;
}) {
  const accessibleLabel = formatTemplate(processLabels.decisionAccessibleLabel, {
    title: node.title,
  });

  return (
    <div className="process-decision" role="group" aria-label={accessibleLabel}>
      <div className="process-decision-symbol" data-shape="hexagon">
        <div className="process-decision-heading">
          <p className="eyebrow text-[0.62rem] text-accent">{renderInlineCopy(processLabels.decision)}</p>
          <h3 className="mt-1 font-display text-base font-semibold text-foreground sm:text-lg">
            {renderInlineCopy(node.title)}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {renderInlineCopy(node.body)}
          </p>
        </div>
      </div>
      {branches.length > 0 && (
        <ul className="sr-only" aria-label={plainInlineText(processLabels.decisionBranchesAccessibleLabel)}>
          {branches.map((branch) => (
            <li key={`${branch.label}-${branch.destination}`}>
              {formatTemplate(processLabels.branchDestinationTemplate, {
                label: branch.label ?? "",
                destination: nodeTitles.get(branch.destination) ?? branch.destination,
              })}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function ProcessFlow({ number, title, nodes, projectTitle, scope }: ProcessFlowProps) {
  const connections = useMemo(
    () => getProcessConnections(nodes, projectTitle),
    [nodes, projectTitle],
  );
  const sideBranchLayout = useMemo(
    () => getSideBranchLayout(connections, nodes),
    [connections, nodes],
  );
  const [openNode, setOpenNode] = useState<string | null>(null);
  const [positions, setPositions] = useState<Map<string, ProcessNodePosition>>(() => new Map());
  const containerRef = useRef<HTMLDivElement>(null);
  const nodeRefs = useRef(new Map<string, HTMLLIElement>());
  const markerId = `process-arrow-${useId().replace(/:/g, "")}`;
  const headingId = scope && `process-heading-${scope}`;
  const nodeTitles = useMemo(() => new Map(nodes.map((node) => [node.id!, node.title])), [nodes]);
  const stepNumbers = useMemo(() => {
    const numbers = new Map<string, string>();
    let number = 0;
    nodes.forEach((node) => {
      if (node.type === "step") numbers.set(node.id!, String(++number).padStart(2, "0"));
    });
    return numbers;
  }, [nodes]);

  const measureNodes = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const containerRect = container.getBoundingClientRect();
    const nextPositions = new Map<string, ProcessNodePosition>();
    nodes.forEach((node) => {
      const element = nodeRefs.current.get(node.id!);
      if (!element) return;
      const shape = element.querySelector<HTMLElement>(".process-decision-symbol");
      const rect = (shape ?? element).getBoundingClientRect();
      nextPositions.set(node.id!, {
        top: rect.top - containerRect.top,
        bottom: rect.bottom - containerRect.top,
        left: rect.left - containerRect.left,
        right: rect.right - containerRect.left,
        centerX: rect.left - containerRect.left + rect.width / 2,
        centerY: rect.top - containerRect.top + rect.height / 2,
      });
    });
    setPositions((previous) => {
      const unchanged =
        previous.size === nextPositions.size &&
        [...nextPositions].every(([id, next]) => {
          const current = previous.get(id);
          return (
            current?.top === next.top &&
            current.bottom === next.bottom &&
            current.left === next.left &&
            current.right === next.right
          );
        });
      return unchanged ? previous : nextPositions;
    });
  }, [nodes]);

  useEffect(() => {
    measureNodes();
    const container = containerRef.current;
    if (!container) return;

    const observer =
      typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measureNodes);
    observer?.observe(container);
    nodeRefs.current.forEach((element) => observer?.observe(element));
    window.addEventListener("resize", measureNodes);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measureNodes);
    };
  }, [measureNodes]);

  useEffect(() => {
    if (typeof ResizeObserver === "undefined") measureNodes();
  }, [measureNodes, openNode]);

  const positionsReady = nodes.every((node) => positions.has(node.id!));
  const { branches, nodeIndices, leftGutter, rightGutter } = sideBranchLayout;
  const rightEdge = Math.max(0, ...[...positions.values()].map((position) => position.right));
  const connectors = positionsReady
    ? connections.flatMap((connection, index) => {
        const position = positions.get(connection.source);
        const destinationPosition = positions.get(connection.destination);
        const sourceIndex = nodeIndices.get(connection.source);
        const destinationIndex = nodeIndices.get(connection.destination);
        if (
          !position ||
          !destinationPosition ||
          sourceIndex === undefined ||
          destinationIndex === undefined
        ) {
          return [];
        }
        const sourceNode = nodes[sourceIndex]!;
        const branch = branches.get(connection);
        const lane = branch?.lane ?? (connection.branchIndex === 1 ? index - 1 : index);
        const geometry = { connection, sourceNode, position, destinationPosition, lane, rightEdge };
        const labelPosition = getConnectorLabelPosition(geometry);
        const verticalLength = Math.abs(position.centerY - destinationPosition.centerY);
        let dashOffset: number | undefined;
        if (branch?.shared && labelPosition) {
          // Start the same dash phase at the destination so shared tracks don't paint solid.
          const side = connection.branchIndex === 2 ? "right" : "left";
          const length =
            Math.abs(labelPosition.x - position[side]) +
            verticalLength +
            Math.abs(labelPosition.x - destinationPosition[side]);
          dashOffset = -length % (branchDashLength + branchDashGap);
        }

        return [
          {
            connection,
            key: `${connection.source}-${connection.destination}-${connection.branchIndex ?? connection.kind}`,
            path: getConnectorPath({ ...geometry, sourceIndex, destinationIndex }),
            isSequential: connection.kind === "sequence" && destinationIndex === sourceIndex + 1,
            labelPosition,
            availableLength: verticalLength - sideBranchLabelOffset,
            dashOffset,
          },
        ];
      })
    : [];

  return (
    <section className="grid gap-4 border-t py-10 md:grid-cols-[14rem_1fr] md:gap-10 md:py-14">
      <h2 id={headingId} className="flex items-baseline gap-3 text-xl font-semibold">
        <span className="font-mono text-sm text-accent">{renderInlineCopy(number)}</span>
        {renderInlineCopy(title)}
      </h2>
      <div className="max-w-3xl text-[1.05rem] leading-relaxed text-muted-foreground">
        <div
          ref={containerRef}
          className="relative"
          role="group"
          aria-labelledby={headingId}
          aria-label={
            headingId
              ? undefined
              : formatTemplate(processLabels.sectionAccessibleLabel, { projectTitle })
          }
        >
          {positionsReady && (
            // Connector coordinates are already in CSS pixels relative to this viewport.
            <svg
              className="pointer-events-none absolute inset-0 z-20 size-full overflow-visible"
            >
              <defs>
                <marker
                  id={markerId}
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-accent)" />
                </marker>
              </defs>
              <g aria-hidden="true">
                {connectors.map(({ connection, key, path, isSequential, dashOffset }) => (
                  <path
                    key={key}
                    data-connector-label={connection.label}
                    d={path}
                    fill="none"
                    stroke="var(--color-accent)"
                    strokeWidth="1.5"
                    strokeDasharray={isSequential ? undefined : `${branchDashLength} ${branchDashGap}`}
                    strokeDashoffset={dashOffset}
                    markerEnd={`url(#${markerId})`}
                    vectorEffect="non-scaling-stroke"
                  >
                    <title>
                      {formatTemplate(
                        connection.label
                          ? processLabels.branchConnectionAccessibleLabelTemplate
                          : processLabels.connectionAccessibleLabelTemplate,
                        {
                          label: connection.label ?? "",
                          source: connection.source,
                          destination: connection.destination,
                        },
                      )}
                    </title>
                  </path>
                ))}
              </g>
              {/* Labels and their outlines always paint above every connector. */}
              <g>
                {connectors.map(({ connection, key, labelPosition, availableLength }) =>
                  connection.label && labelPosition ? (
                    <FlowConnectorLabel
                      key={key}
                      label={connection.label.trim()}
                      labelPosition={labelPosition}
                      availableLength={availableLength}
                    />
                  ) : null,
                )}
              </g>
            </svg>
          )}
          <ol
            className="process-flow-list space-y-8"
            data-has-right-branch={rightGutter > 0 || undefined}
            style={
              {
                "--process-left-gutter": `${leftGutter}px`,
                "--process-right-gutter": `${rightGutter}px`,
              } as CSSProperties
            }
          >
            {nodes.map((node) => (
              <li
                key={node.id!}
                id={nodeAnchor(node.id!, scope)}
                ref={(element) => {
                  if (element) nodeRefs.current.set(node.id!, element);
                  else nodeRefs.current.delete(node.id!);
                }}
                tabIndex={-1}
                className="relative z-10"
              >
                {node.type === "step" ? (
                  <StepNode
                    node={node}
                    number={stepNumbers.get(node.id!) ?? ""}
                    isOpen={openNode === node.id}
                    detailsId={`${nodeAnchor(node.id!, scope)}-details`}
                    onToggle={() => {
                      const id = node.id!;
                      setOpenNode((current) => (current === id ? null : id));
                    }}
                  />
                ) : (
                  <DecisionNode
                    node={node}
                    branches={connections.filter((connection) => connection.source === node.id)}
                    nodeTitles={nodeTitles}
                  />
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
