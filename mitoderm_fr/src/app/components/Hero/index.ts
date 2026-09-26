import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import * as v1 from "./v1/Hero";

export const HERO_COMPONENT_ID = "Hero";

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1 },
});

export const Hero = createVersionedComponent<VersionedProps<typeof v1.Hero>>(HERO_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.Hero }]),
));
