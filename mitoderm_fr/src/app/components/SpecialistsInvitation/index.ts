// @imports_start
import * as V1 from "./v1/useVersion";
import * as V2 from "./v2/useVersion";
import * as V3 from "./v3/useVersion";
import * as V4 from "./v4/useVersion";
import * as V5 from "./v5/useVersion";
import * as V6 from "./v6/useVersion";
import * as V7 from "./v7/useVersion";
import * as V9 from "./v9/useVersion";
import * as V10 from "./v10/useVersion";
import * as V11 from "./v11/useVersion";
import * as V12 from "./v12/useVersion";
import * as V13 from "./v13/useVersion";
import * as V14 from "./v14/useVersion";
import * as V15 from "./v15/useVersion";
import * as V16 from "./v16/useVersion";
import * as V17 from "./v17/useVersion";
import * as V18 from "./v18/useVersion";
import * as V19 from "./v19/useVersion";
import * as V20 from "./v20/useVersion";
import * as V21 from "./v21/useVersion";
import * as V22 from "./v22/useVersion";
import * as V23 from "./v23/useVersion";
import * as V24 from "./v24/useVersion";
import * as V25 from "./v25/useVersion";
import * as V26 from "./v26/useVersion";
import * as V27 from "./v27/useVersion";
import * as V28 from "./v28/useVersion";
import * as V29 from "./v29/useVersion";
import * as V30 from "./v30/useVersion";
import * as V32 from "./v32/useVersion";
import * as V33 from "./v33/useVersion";
import * as V34 from "./v34/useVersion";
import * as V35 from "./v35/useVersion";
import * as V36 from "./v36/useVersion";
import * as V37 from "./v37/useVersion";
import * as V38 from "./v38/useVersion";
import * as V39 from "./v39/useVersion";
import * as V40 from "./v40/useVersion";
import * as V41 from "./v41/useVersion";
import * as V42 from "./v42/useVersion";
import * as V43 from "./v43/useVersion";
import * as V44 from "./v44/useVersion";
import * as V45 from "./v45/useVersion";
import * as V46 from "./v46/useVersion";
import * as V47 from "./v47/useVersion";
import * as V48 from "./v48/useVersion";
import * as V49 from "./v49/useVersion";
import * as V50 from "./v50/useVersion";
import * as V51 from "./v51/useVersion";
import * as V52 from "./v52/useVersion";
import * as V53 from "./v53/useVersion";
// @imports_end
import { createVersionedComponent } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import identity from "./identity.json";

// ID берётся из метаданных экземпляра, исходники шаблона копируются без замены строк.
export const COMPONENT_ID = identity.id;
const versions = () => ({
  // @versions_start
  v1: { Component: V1.Component, dictionary: V1.dictionary },
  v2: { Component: V2.Component, dictionary: V2.dictionary },
  v3: { Component: V3.Component, dictionary: V3.dictionary },
  v4: { Component: V4.Component, dictionary: V4.dictionary },
  v5: { Component: V5.Component, dictionary: V5.dictionary },
  v6: { Component: V6.Component, dictionary: V6.dictionary },
  v7: { Component: V7.Component, dictionary: V7.dictionary },
  v9: { Component: V9.Component, dictionary: V9.dictionary },
  v10: { Component: V10.Component, dictionary: V10.dictionary },
  v11: { Component: V11.Component, dictionary: V11.dictionary },
  v12: { Component: V12.Component, dictionary: V12.dictionary },
  v13: { Component: V13.Component, dictionary: V13.dictionary },
  v14: { Component: V14.Component, dictionary: V14.dictionary },
  v15: { Component: V15.Component, dictionary: V15.dictionary },
  v16: { Component: V16.Component, dictionary: V16.dictionary },
  v17: { Component: V17.Component, dictionary: V17.dictionary },
  v18: { Component: V18.Component, dictionary: V18.dictionary },
  v19: { Component: V19.Component, dictionary: V19.dictionary },
  v20: { Component: V20.Component, dictionary: V20.dictionary },
  v21: { Component: V21.Component, dictionary: V21.dictionary },
  v22: { Component: V22.Component, dictionary: V22.dictionary },
  v23: { Component: V23.Component, dictionary: V23.dictionary },
  v24: { Component: V24.Component, dictionary: V24.dictionary },
  v25: { Component: V25.Component, dictionary: V25.dictionary },
  v26: { Component: V26.Component, dictionary: V26.dictionary },
  v27: { Component: V27.Component, dictionary: V27.dictionary },
  v28: { Component: V28.Component, dictionary: V28.dictionary },
  v29: { Component: V29.Component, dictionary: V29.dictionary },
  v30: { Component: V30.Component, dictionary: V30.dictionary },
  v32: { Component: V32.Component, dictionary: V32.dictionary },
  v33: { Component: V33.Component, dictionary: V33.dictionary },
  v34: { Component: V34.Component, dictionary: V34.dictionary },
  v35: { Component: V35.Component, dictionary: V35.dictionary },
  v36: { Component: V36.Component, dictionary: V36.dictionary },
  v37: { Component: V37.Component, dictionary: V37.dictionary },
  v38: { Component: V38.Component, dictionary: V38.dictionary },
  v39: { Component: V39.Component, dictionary: V39.dictionary },
  v40: { Component: V40.Component, dictionary: V40.dictionary },
  v41: { Component: V41.Component, dictionary: V41.dictionary },
  v42: { Component: V42.Component, dictionary: V42.dictionary },
  v43: { Component: V43.Component, dictionary: V43.dictionary },
  v44: { Component: V44.Component, dictionary: V44.dictionary },
  v45: { Component: V45.Component, dictionary: V45.dictionary },
  v46: { Component: V46.Component, dictionary: V46.dictionary },
  v47: { Component: V47.Component, dictionary: V47.dictionary },
  v48: { Component: V48.Component, dictionary: V48.dictionary },
  v49: { Component: V49.Component, dictionary: V49.dictionary },
  v50: { Component: V50.Component, dictionary: V50.dictionary },
  v51: { Component: V51.Component, dictionary: V51.dictionary },
  v52: { Component: V52.Component, dictionary: V52.dictionary },
  v53: { Component: V53.Component, dictionary: V53.dictionary },
  // @versions_end
});
export const Component = createVersionedComponent<{ id?: string }>(COMPONENT_ID, versions);
export function getDictionary() { return selectVersion(COMPONENT_ID, versions()).value.dictionary; }
export function getVersions() { return Object.keys(versions()); }
