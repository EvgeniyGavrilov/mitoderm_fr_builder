import packageInfo from '../../../../package.json';

export function BuildVersion() {
  return <span className="mito-build-version" data-build-version={packageInfo.version} style={{ marginInlineStart: '0.5rem', whiteSpace: 'nowrap', fontSize: '0.75rem', opacity: 0.65 }}>v{packageInfo.version}</span>;
}
