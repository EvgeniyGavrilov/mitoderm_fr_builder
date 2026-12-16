import buildInfo from '../../build-version.json';

export function BuildVersion() {
  return <span className="mito-build-version" data-build-version={buildInfo.version} style={{ fontSize: '0.75rem', opacity: 0.65 }}>v{buildInfo.version}</span>;
}
