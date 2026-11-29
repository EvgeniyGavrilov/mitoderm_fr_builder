import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ComponentPreview } from "./ComponentPreview";
import type { ImportNode, PreviewSnapshot } from "./types";
const node:ImportNode={id:'card',name:'ProductMedia.tsx',path:'src/ProductMedia.tsx',kind:'file',size:100,text:true,componentCandidate:true};
const snapshot:PreviewSnapshot={previewId:'p_test',html:'<!doctype html><p>Preview</p>',dependencies:['src/ProductMedia.tsx'],diagnostics:['next/image: adapter']};
it('builds only after confirmation and renders without same-origin permission',async()=>{
 const create=vi.fn(async()=>snapshot);render(<ComponentPreview importId="i_test" node={node} nodes={[node]} createPreview={create}/>);
 expect(create).not.toHaveBeenCalled();fireEvent.click(screen.getByRole('button',{name:'Открыть preview'}));
 const iframe=await screen.findByTitle('Preview ProductMedia.tsx');expect(iframe).toHaveAttribute('sandbox','allow-scripts');expect(iframe).toHaveAttribute('srcdoc',snapshot.html);expect(iframe).not.toHaveAttribute('src');
 expect(create).toHaveBeenCalledWith('i_test',expect.objectContaining({nodeId:'card',exportName:'default',props:expect.objectContaining({accent:'teal'})}),expect.any(AbortSignal));
 expect(screen.getByText('next/image: adapter')).toBeInTheDocument();
 fireEvent(window,new MessageEvent('message',{source:iframe.contentWindow,data:{type:'figma-preview',previewId:'p_test',state:'ready'}}));
 expect(screen.getByRole('status')).toHaveTextContent('Preview готов');
});
it('validates props and shows build errors without removing controls',async()=>{
 const create=vi.fn(async()=>{throw new Error('Нужен Sass-компилятор')});render(<ComponentPreview importId="i_test" node={node} nodes={[node]} createPreview={create}/>);
 fireEvent.change(screen.getByLabelText('Props (JSON)'),{target:{value:'[]'}});fireEvent.click(screen.getByRole('button',{name:'Открыть preview'}));
 expect(screen.getByRole('alert')).toHaveTextContent('JSON-объект');expect(create).not.toHaveBeenCalled();
 fireEvent.change(screen.getByLabelText('Props (JSON)'),{target:{value:'{}'}});fireEvent.click(screen.getByRole('button',{name:'Открыть preview'}));
 expect(await screen.findByRole('alert')).toHaveTextContent('Sass');expect(screen.getByRole('button',{name:'Открыть preview'})).toBeEnabled();
});
it('ignores messages from other frames and aborts when unmounted',async()=>{
 let finish!:(value:PreviewSnapshot)=>void;const create=vi.fn(()=>new Promise<PreviewSnapshot>(resolve=>{finish=resolve}));
 const view=render(<ComponentPreview importId="i_test" node={node} nodes={[node]} createPreview={create}/>);
 fireEvent.click(screen.getByRole('button',{name:'Открыть preview'}));view.unmount();expect(create.mock.calls[0][2].aborted).toBe(true);await act(async()=>finish(snapshot));
 const again=vi.fn(async()=>snapshot);render(<ComponentPreview importId="i_test" node={node} nodes={[node]} createPreview={again}/>);
 fireEvent.click(screen.getByRole('button',{name:'Открыть preview'}));await screen.findByTitle('Preview ProductMedia.tsx');
 fireEvent(window,new MessageEvent('message',{source:window,data:{type:'figma-preview',previewId:'p_test',state:'error',message:'forged'}}));
 expect(screen.queryByText('forged')).toBeNull();
});
it('passes local image selection and updated props on rebuild',async()=>{
 const create=vi.fn(async()=>snapshot);const image={...node,id:'image',name:'product.png',path:'public/product.png',text:false,componentCandidate:false};
 render(<ComponentPreview importId="i_test" node={node} nodes={[node,image]} createPreview={create}/>);
 fireEvent.change(screen.getByLabelText('Изображение для props.image'),{target:{value:'image'}});
 fireEvent.change(screen.getByLabelText('Props (JSON)'),{target:{value:'{"accent":"gold","alt":"Product"}'}});
 fireEvent.click(screen.getByRole('button',{name:'Открыть preview'}));
 await waitFor(()=>expect(create).toHaveBeenCalledWith('i_test',expect.objectContaining({imageNodeId:'image',props:{accent:'gold',alt:'Product'}}),expect.any(AbortSignal)));
});

it('keeps runtime failures visible even if the same frame later reports ready',async()=>{
 const create=vi.fn(async()=>snapshot);render(<ComponentPreview importId="i_test" node={node} nodes={[node]} createPreview={create}/>);
 fireEvent.click(screen.getByRole('button',{name:'Открыть preview'}));const iframe=await screen.findByTitle('Preview ProductMedia.tsx');
 fireEvent(window,new MessageEvent('message',{source:iframe.contentWindow,data:{type:'figma-preview',previewId:'p_test',state:'error',message:'Missing provider'}}));
 fireEvent(window,new MessageEvent('message',{source:iframe.contentWindow,data:{type:'figma-preview',previewId:'p_test',state:'ready'}}));
 expect(screen.getByRole('alert')).toHaveTextContent('Missing provider');expect(screen.queryByText('Preview готов')).toBeNull();
});
