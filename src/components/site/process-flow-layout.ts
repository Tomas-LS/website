import type { ProcessConnection, ProcessNode } from "@/content/projects";
import { plainInlineText } from "@/lib/inline-text";

export type ProcessNodePosition = {
  top: number;
  bottom: number;
  left: number;
  right: number;
  centerX: number;
  centerY: number;
};

const connectorClearance = 16;
const leftLaneStart = 12;
const leftLaneSpacing = 10;
const rightLaneStart = connectorClearance * 2;
const rightLaneSpacing = 8;
const labelGutter = 18;
export const sideBranchLabelOffset = 12;

type SideBranchLane = { lane: number; shared: boolean };
type SideBranchGroup = { start: number; end: number; routes: ProcessConnection[] };

export function getSideBranchLayout(connections: ProcessConnection[], nodes: ProcessNode[]) {
  const nodeIndices = new Map(nodes.map((node, index) => [node.id!, index]));
  const branches = new Map<ProcessConnection, SideBranchLane>();
  const [leftCount = 0, rightCount = 0] = [0, 2].map((side) => {
    const groups = new Map<string, SideBranchGroup>();
    for (const connection of connections) {
      if (connection.branchIndex !== side) continue;

      const source = nodeIndices.get(connection.source);
      const destination = nodeIndices.get(connection.destination);
      if (source === undefined || destination === undefined) continue;
      const key = JSON.stringify([connection.destination, plainInlineText(connection.label ?? "").trim()]);
      const group = groups.get(key) ?? { start: destination, end: destination, routes: [] };
      group.start = Math.min(group.start, source);
      group.end = Math.max(group.end, source);
      group.routes.push(connection);
      groups.set(key, group);
    }

    const lanes: SideBranchGroup[][] = [];
    // Fit shorter routes first so a loop surrounding another one can run outside it.
    const orderedGroups = [...groups.values()].sort(
      (a, b) => a.end - a.start - (b.end - b.start) || a.start - b.start,
    );
    for (const group of orderedGroups) {
      const lane = lanes.find((routes) =>
        routes.every((route) => route.end < group.start || group.end < route.start),
      );
      if (lane) lane.push(group);
      else lanes.push([group]);
    }

    lanes.forEach((groupsInLane, index) => {
      for (const { routes } of groupsInLane) {
        for (const connection of routes) {
          branches.set(connection, {
            lane: side === 0 ? lanes.length - index : index,
            shared: routes.length > 1,
          });
        }
      }
    });
    return lanes.length;
  });

  return {
    branches,
    nodeIndices,
    leftGutter: leftLaneStart + leftCount * leftLaneSpacing + labelGutter,
    rightGutter: rightCount ? rightLaneStart + (rightCount - 1) * rightLaneSpacing + labelGutter : 0,
  };
}

function decisionAnchor(position: ProcessNodePosition, branchIndex: number) {
  if (branchIndex === 0) return { x: position.left, y: position.centerY };
  if (branchIndex === 1) return { x: position.centerX, y: position.bottom };
  return { x: position.right, y: position.centerY };
}

export function getConnectorPath({
  connection,
  sourceNode,
  position,
  destinationPosition,
  sourceIndex,
  destinationIndex,
  lane,
  rightEdge,
}: {
  connection: ProcessConnection;
  sourceNode: ProcessNode;
  position: ProcessNodePosition;
  destinationPosition: ProcessNodePosition;
  sourceIndex: number;
  destinationIndex: number;
  lane: number;
  rightEdge?: number;
}) {
  const isSequential = connection.kind === "sequence" && destinationIndex === sourceIndex + 1;
  const laneX = leftLaneStart + (connection.kind === "branch" ? lane : lane % 5) * leftLaneSpacing;

  if (connection.kind === "branch" && sourceNode.type === "decision") {
    const branchIndex = connection.branchIndex ?? 0;
    const anchor = decisionAnchor(position, branchIndex);
    if (branchIndex === 1) {
      if (destinationIndex === sourceIndex + 1 && destinationPosition.top >= position.bottom + 8) {
        return [`M ${anchor.x} ${anchor.y}`, `V ${destinationPosition.top - 8}`].join(" ");
      }

      const clearY = position.bottom + connectorClearance;
      const sideLaneX =
        Math.max(4, Math.min(position.left, destinationPosition.left) - connectorClearance) -
        (lane % 3) * 8;
      return [
        `M ${anchor.x} ${anchor.y}`,
        `V ${clearY}`,
        `H ${sideLaneX}`,
        `V ${destinationPosition.centerY}`,
        `H ${destinationPosition.left}`,
      ].join(" ");
    }
    if (branchIndex === 0) {
      return [
        `M ${anchor.x} ${anchor.y}`,
        `H ${laneX}`,
        `V ${destinationPosition.centerY}`,
        `H ${destinationPosition.left}`,
      ].join(" ");
    }
    const rightLaneX = getSideLaneX(position, destinationPosition, lane, "right", rightEdge);
    const targetApproachX = destinationPosition.right + connectorClearance;
    return [
      `M ${anchor.x} ${anchor.y}`,
      `H ${rightLaneX}`,
      `V ${destinationPosition.centerY}`,
      `H ${targetApproachX}`,
      `H ${destinationPosition.right}`,
    ].join(" ");
  }

  if (isSequential) {
    return `M ${position.centerX} ${position.bottom} L ${destinationPosition.centerX} ${destinationPosition.top - 8}`;
  }
  return [
    `M ${position.left} ${position.centerY}`,
    `H ${laneX}`,
    `V ${destinationPosition.centerY}`,
    `H ${destinationPosition.left}`,
  ].join(" ");
}

export function getConnectorLabelPosition({
  connection,
  sourceNode,
  position,
  destinationPosition,
  lane = 0,
  rightEdge,
}: {
  connection: ProcessConnection;
  sourceNode: ProcessNode;
  position: ProcessNodePosition;
  destinationPosition: ProcessNodePosition;
  lane?: number;
  rightEdge?: number;
}) {
  if (connection.kind !== "branch" || sourceNode.type !== "decision") return null;
  const branchIndex = connection.branchIndex ?? 0;
  const anchor = decisionAnchor(position, branchIndex);
  if (branchIndex === 1) {
    return { x: anchor.x + 8, y: anchor.y + 18, anchor: "start" as const, rotate: 0 };
  }
  return {
    x: getSideLaneX(position, destinationPosition, lane, branchIndex === 0 ? "left" : "right", rightEdge),
    y: anchor.y - sideBranchLabelOffset,
    anchor: "start" as const,
    rotate: -90,
  };
}

export function splitBranchLabel(label: string) {
  const middle = Math.ceil(label.length / 2);
  const breaks = [...label.matchAll(/\s+/g)].map((match) => match.index);
  const split = breaks.reduce((nearest, index) => {
    return Math.abs(index - middle) < Math.abs(nearest - middle) ? index : nearest;
  }, breaks[0] ?? middle);

  return [label.slice(0, split).trimEnd(), label.slice(split).trimStart()];
}

function getSideLaneX(
  position: ProcessNodePosition,
  destinationPosition: ProcessNodePosition,
  lane: number,
  side: "left" | "right",
  rightEdge = Math.max(position.right, destinationPosition.right),
) {
  if (side === "left") return leftLaneStart + lane * leftLaneSpacing;
  return rightEdge + rightLaneStart + lane * rightLaneSpacing;
}
