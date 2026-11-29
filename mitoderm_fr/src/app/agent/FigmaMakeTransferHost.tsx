import { FolderInput } from "lucide-react";
import { FigmaMakeTransfer, type FigmaTransferTransport } from "../../figma-make-transfer";
import { ChatSection } from "./ChatSection";
import { figmaTransferTransport } from "./figmaTransferTransport";

// Mounted only inside the authenticated editor chat in versions development mode.
export function FigmaMakeTransferHost({ transport = figmaTransferTransport }: { transport?: FigmaTransferTransport }) {
  return <ChatSection title="Figma Make" sectionKey="figma-make-transfer" icon={FolderInput} order={4.5} lazy>
    <FigmaMakeTransfer transport={transport} />
  </ChatSection>;
}
