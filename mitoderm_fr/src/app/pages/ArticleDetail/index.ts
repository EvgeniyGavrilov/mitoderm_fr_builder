import identity from "./identity.json";
import { createVersionedComponent, type VersionedProps } from "@app/versioning/VersionedComponent";
import { selectVersion } from "@app/versioning/versions";
import * as v1 from "./v1/ArticleDetail";
import { articleDetailDictionary } from "./v1/ArticleDetail.dict";
export * from "./v1/ArticleDetail.dict";

export const ARTICLE_DETAIL_COMPONENT_ID = identity.id;

// Register versions here; implementation and translations switch together.
const versions = () => ({
  v1: { ...v1, dictionary: articleDetailDictionary },
});

export const ArticleDetail = createVersionedComponent<VersionedProps<typeof v1.ArticleDetail>>(ARTICLE_DETAIL_COMPONENT_ID, () => Object.fromEntries(
  Object.entries(versions()).map(([version, module]) => [version, { Component: module.ArticleDetail, dictionary: "dictionary" in module ? module.dictionary : undefined }]),
));

export function getArticleDetailDictionary() {
  return selectVersion(ARTICLE_DETAIL_COMPONENT_ID, versions()).value.dictionary;
}

export const PAGE_ID = ARTICLE_DETAIL_COMPONENT_ID;
export { ArticleDetail as Page };
export function getVersions() { return Object.keys(versions()); }
