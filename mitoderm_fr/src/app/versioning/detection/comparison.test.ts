import { expect, it } from "vitest";
import { SpatialDetector } from "./SpatialDetector";

it("compares cached coordinate lookup with current DOM scanning on full-width sections", () => {
  const results: object[] = [];
  for (const count of [12,100,1000]) {
    const container = document.createElement("main"); document.body.append(container);
    const targets = Array.from({ length: count }, (_,i) => {
      const root = document.createElement("section"), child = document.createElement("span");
      root.append(child); container.append(root);
      root.getBoundingClientRect = () => ({ left: 0,right: 1920,top: i*100,bottom: (i+1)*100,width: 1920,height: 100 }) as DOMRect;
      return { id: String(i), roots: () => [root], root, child };
    });
    const spatial = new SpatialDetector();
    targets.forEach(target => spatial.register(target));
    const last = targets[count-1], query = { x: 500,y: (count-1)*100+50,node: last.child };
    expect(spatial.find(query)?.id).toBe(last.id); // Строим индекс до замера повторных запросов.
    const iterations = 2000;
    const startDom = performance.now();
    let found = "";
    for (let i=0;i<iterations;i++) {
      for (const target of targets) if (target.root.contains(query.node)) found = target.id;
    }
    const domMs = performance.now()-startDom;
    const startSpatial = performance.now();
    for (let i=0;i<iterations;i++) found = spatial.find(query)!.id;
    const spatialMs = performance.now()-startSpatial;
    expect(found).toBe(last.id);
    const startRefresh = performance.now(); spatial.refresh();
    results.push({ count, queries: iterations, domMs: +domMs.toFixed(2), spatialMs: +spatialMs.toFixed(2), refreshMs: +(performance.now()-startRefresh).toFixed(2) });
    spatial.dispose(); container.remove();
  }
  // Диагностика, не порог скорости: время зависит от машины и jsdom не является браузером.
  console.table(results);
});
