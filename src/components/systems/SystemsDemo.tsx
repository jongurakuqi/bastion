"use client";

import SystemsBoard from "@/components/systems/SystemsBoard";
import { bottleneckOf, demoAt, DEMO_GRAPH, nodeLabel } from "@/lib/systems/demo-matrix";

export default function SystemsDemo() {
  return <SystemsBoard demo graph={DEMO_GRAPH} read={demoAt} labelOf={nodeLabel} bottleneckOf={bottleneckOf} />;
}
