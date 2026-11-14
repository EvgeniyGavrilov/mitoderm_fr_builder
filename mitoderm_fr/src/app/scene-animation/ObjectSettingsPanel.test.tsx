import { render, screen, fireEvent } from '@testing-library/react';
import { expect, it } from 'vitest';
import * as THREE from 'three';
import { createSceneBridge } from './sceneBridge';
import { ObjectSettingsPanel } from './ObjectSettingsPanel';
it('copies a template from the object tab using the shared editor API',()=>{
 const bridge=createSceneBridge(new THREE.Scene(),[],()=>{},{speed:1,density:0,particleSize:1});
 bridge.api.addObject!({id:'asset-vial',name:'Флакон',kind:'vial',settings:{}});
 const view=render(<ObjectSettingsPanel api={bridge.api} object={bridge.api.objects().find(o=>o.id==='asset-vial')} />);
 fireEvent.click(screen.getByRole('button',{name:'Копировать флакон'}));
 expect(bridge.api.addedObjects!()).toHaveLength(2);
 expect(bridge.api.addedObjects!()[1].kind).toBe('vial');
 view.unmount();bridge.dispose();
});
