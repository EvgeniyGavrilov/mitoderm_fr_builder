export type FigmaOptions = {designContext:boolean;screenshot:boolean;metadata:boolean;variables:boolean};
export type FigmaSource = {id:string;name:string;description:string;url:string;email:string;connectionId:string;options:FigmaOptions;tokenEstimate?:import("./TokenUsage").SourceEstimate};
