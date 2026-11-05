import { expect, it } from 'vitest';
import { BUILTIN_PRESETS, capturePreset, instantiatePreset, mergeInitialProject, parsePresets, serializePresets } from './presets';
import { emptyProject, parseProject, sampleClip } from './model';
import defaultProject from '../components/SpecialistsInvitation/v53/scene-animations.json';

it('ships the requested full-circle project and returns to the original position', () => {
  const preset = BUILTIN_PRESETS[0], project = parseProject(JSON.stringify(defaultProject));
  expect(project).toEqual(preset.project);
  const clip = project.clips[0];
  expect(clip.path).toMatchObject({ type: 'orbit', turns: 1, plane: 'xy' });
  const start = sampleClip(clip, 0), end = sampleClip(clip, 1);
  for (const key of ['x', 'y', 'z'] as const) { expect(start[key]).toBeCloseTo(0); expect(end[key]).toBeCloseTo(0); }
  expect(sampleClip(clip, .25).x).toBeCloseTo(-.5);
  expect(sampleClip(clip, .5).y).toBeCloseTo(-1);
  expect(project.bindings[0]).toMatchObject({ targetId: 'envelope', driver: 'scroll', enabled: true });
  expect(project.anchors[0]).toMatchObject({ endSelector: 'footer[data-version]', startViewport: 0, endViewport: 1, pin: true });
  expect(project.anchors[0].selector).toContain('product/exocell-mask');
});
it('copies preset references and retargets independent instances without replacing existing work', () => {
  const preset = BUILTIN_PRESETS[0];
  const once = instantiatePreset(emptyProject(), preset, 'card');
  const twice = instantiatePreset(once, preset, 'welcome');
  expect(twice.clips).toHaveLength(2); expect(twice.anchors).toHaveLength(2);
  expect(new Set(twice.clips.map(clip => clip.id)).size).toBe(2);
  expect(twice.bindings.map(binding => binding.targetId)).toEqual(['card', 'welcome']);
  expect(twice.bindings[1].source).toBe(twice.anchors[1].id);
  twice.clips[1].name = 'Changed'; expect(preset.project.clips[0].name).not.toBe('Changed');
  expect(once.clips[0].name).not.toBe('Changed');
});
it('captures and round trips reusable motion with the relevant scroll range', () => {
  const project = BUILTIN_PRESETS[0].project;
  const preset = capturePreset(project, project.clips[0], 'envelope');
  expect(parsePresets(serializePresets([preset]))).toEqual([preset]);
  expect(preset.project.bindings).toHaveLength(1); expect(preset.project.anchors).toHaveLength(1);
  const copy = capturePreset(project, project.clips[0], 'card'); expect(copy.project.bindings).toHaveLength(0);
  expect(() => parsePresets('{"version":2,"presets":[]}')).toThrow();
  expect(() => parsePresets(JSON.stringify({ version: 1, presets: [{ ...preset, project: { ...project, anchors: [{ ...project.anchors[0], startViewport: 2 }] } }] }))).toThrow();
});
it('merges new defaults idempotently while retaining existing transforms and edited clips', () => {
  const original = { ...emptyProject(), objects: { envelope: { x: 3 } } };
  const merged = mergeInitialProject(original, BUILTIN_PRESETS[0].project);
  merged.clips[0].name = 'My edited circle';
  const again = mergeInitialProject(merged, BUILTIN_PRESETS[0].project);
  expect(again.clips).toHaveLength(1); expect(again.clips[0].name).toBe('My edited circle');
  expect(again.objects.envelope.x).toBe(3); expect(original.clips).toHaveLength(0);
});
it('migrates only the start of existing circle bindings to Header while preserving other edits', async () => {
  const { migrateHeaderStart } = await import('./presets');
  const project = structuredClone(BUILTIN_PRESETS[0].project);
  project.clips[0].name = 'My circle';
  project.anchors[0] = { ...project.anchors[0], name: 'Old range', selector: '[data-scene-page="product/exocell-mask"] [data-scene-anchor="specialists-invitation"]', endViewport: .5 };
  const next = migrateHeaderStart(project);
  expect(next.anchors[0].selector).toContain('site-header');
  expect(next.anchors[0].startViewport).toBe(0);
  expect(next.anchors[0].endViewport).toBe(.5);
  expect(next.clips[0].name).toBe('My circle');
  expect(next.bindings).toEqual(project.bindings);
  expect(project.anchors[0].selector).toContain('specialists-invitation');
  expect(migrateHeaderStart(next)).toEqual(next);
});
