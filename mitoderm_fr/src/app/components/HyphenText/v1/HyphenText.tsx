import { EditableText } from "@app/versioning/EditableText";
import { Fragment } from "react";

/**
 * Renders text whose hyphens are set in the body face instead of the display
 * face. The display serif draws a short, slightly angled hyphen, which reads as
 * crooked in wide-tracked lockups like "V-TECH"; the body face's hyphen is a
 * straight bar and sits level with the caps.
 */
export function HyphenText({ children }: { children: string }) {
  const parts = children.split("-");
  const text = (
    <>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 && (
            <span
              style={{
                fontFamily: "var(--font-body)",
                fontWeight: 400,
                letterSpacing: "normal",
                // Nudged up to the optical middle of the caps.
                verticalAlign: "0.06em",
                display: "inline-block",
                padding: "0 0.06em",
              }}
            >
              -
            </span>
          )}
          {part}
        </Fragment>
      ))}
    </>
  );
  return <EditableText>{text}</EditableText>;
}
