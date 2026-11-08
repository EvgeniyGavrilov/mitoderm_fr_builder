import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { ComponentDictionaryContext } from '@i18n/componentDictionary';
import { dictionary } from './Component.dict';
vi.mock('@app/versioning/EditingContext', async original => ({ ...await original<typeof import('@app/versioning/EditingContext')>(), useTextEditingEnabled: () => true }));
vi.mock('@app/auth/useEditorAuthenticated', () => ({ useEditorAuthenticated: () => true }));
vi.mock('./envelopeScene', () => ({ createEnvelopeScene: () => ({ setLight() {}, setTextLight() {}, dispose() {}, open() {}, editor: {
  setEnabled() {}, configure() {}, setPlayback() {}, highlight() {}, clearPreview() {}, emit() {}, setProgress() {}, preview() {},
  objects: () => [{ id: 'welcome', name: 'WELCOME', depth: 0, channels: ['x'] }],
} }) }));
afterEach(cleanup);
it('anchors editor launch controls to the invitation without putting the panel into its measured stage', async () => {
  const view = renderWithLanguage(<ComponentDictionaryContext.Provider value={dictionary}><Component id="invitation" /></ComponentDictionaryContext.Provider>);
  const toggle = await screen.findByRole('button', { name: /Редактор 3D/ });
  const section = view.container.querySelector('#invitation')!;
  expect(section).toContainElement(toggle);
  expect(toggle.closest('.mito-invitation-v51__stage')).toBeNull();
  expect(toggle.closest('.scene-editor')).toHaveClass('scene-editor__launcher-inline');
  fireEvent.click(toggle);
  expect(section).not.toContainElement(screen.getByRole('region', { name: 'Редактор анимаций 3D v2' }));
});
