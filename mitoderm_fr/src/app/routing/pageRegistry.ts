import { Page as ProductVTechSystem } from "@pages/ProductVTechSystem";
import { Page as ProductExocellMask } from "@pages/ProductExocellMask";
import { Page as ProductExotechGel } from "@pages/ProductExotechGel";
import { Page as ProductExosignalHair } from "@pages/ProductExosignalHair";
import { Page as ProductExosignalSpray } from "@pages/ProductExosignalSpray";
import { Page as ProductExonad } from "@pages/ProductExonad";
import { Page as ProductMitoscan } from "@pages/ProductMitoscan";
import { Page as ProductMitopen } from "@pages/ProductMitopen";
import { Page as ProductBiospiculeSerumRenew } from "@pages/ProductBiospiculeSerumRenew";
import { Page as ProductBiospiculeSerumDefense } from "@pages/ProductBiospiculeSerumDefense";
import { Page as ProductSpiculeSerumMicroBoost } from "@pages/ProductSpiculeSerumMicroBoost";
import { Page as ProductDermaRecoveryCream } from "@pages/ProductDermaRecoveryCream";
import { Home } from "@pages/Home";
import { ProductDetail } from "@pages/ProductDetail";
import { Specialists } from "@pages/Specialists";
import { SpecialistDetail } from "@pages/SpecialistDetail";
import { Journal } from "@pages/Journal";
import { ArticleDetail } from "@pages/ArticleDetail";
import { Events } from "@pages/Events";
import { Legal } from "@pages/Legal";

// Общий реестр только страниц из pages/. Его используют роутер и селект.
export const pageRegistry = { Home, ProductDetail, Specialists, SpecialistDetail, Journal, ArticleDetail, Events, Legal, ProductVTechSystem, ProductExocellMask, ProductExotechGel, ProductExosignalHair, ProductExosignalSpray, ProductExonad, ProductMitoscan, ProductMitopen, ProductBiospiculeSerumRenew, ProductBiospiculeSerumDefense, ProductSpiculeSerumMicroBoost, ProductDermaRecoveryCream };
