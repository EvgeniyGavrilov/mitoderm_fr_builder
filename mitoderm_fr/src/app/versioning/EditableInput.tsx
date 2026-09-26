import { forwardRef, type ComponentPropsWithoutRef } from "react";
import type { DictKey } from "@i18n/dictionary";
import { EditableText } from "./EditableText";

type PlaceholderSource = { placeholderKey?: DictKey };

/** The real input stays mounted; only its placeholder is an editor target. */
export const EditableInput = forwardRef<HTMLInputElement, ComponentPropsWithoutRef<"input"> & PlaceholderSource>(
  function EditableInput({ placeholderKey, ...props }, ref) {
    return <EditableText as="input" {...props} ref={ref} editField="placeholder" translationKey={placeholderKey} />;
  },
);
export const EditableTextarea = forwardRef<HTMLTextAreaElement, ComponentPropsWithoutRef<"textarea"> & PlaceholderSource>(
  function EditableTextarea({ placeholderKey, ...props }, ref) {
    return <EditableText as="textarea" {...props} ref={ref} editField="placeholder" translationKey={placeholderKey} />;
  },
);
