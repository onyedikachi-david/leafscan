import { expect, open, test } from "nsh/test";
import { FULL_CROP } from "./src/engine/bridge";
import { buildPdfBytes } from "./src/engine/pdf";
import type { ScanPage } from "./src/types";

test("walks through no-login Liquid Glass onboarding and navigates all 4 tabs", async () => {
  const app = await open("./App.tsx");
  expect(app.texts()).toContain("Paper, turned into light.");
  expect(app.texts()).toContain("No Login Ever");

  await app.press("id:onboarding-next");
  expect(app.texts()).toContain("Pick your signature scan look");
  await app.press("id:onboard-filter-bw");

  await app.press("id:onboarding-next");
  expect(app.texts()).toContain("Choose your Liquid Glass");
  await app.press("id:onboarding-next");

  expect(app.texts()).toContain("Smart Scan");
  expect(app.texts()).toContain("Recents");

  await app.press("id:nav-files");
  expect(app.texts()).toContain("Local Vault");
  expect(app.texts()).toContain("Signed Documents");

  await app.press("id:nav-tools");
  expect(app.texts()).toContain("Tools");
  expect(app.texts()).toContain("Add Watermark");

  await app.press("id:nav-settings");
  expect(app.texts()).toContain("Leafscan");
  expect(app.texts()).toContain("No Login");
});

test("captures a sample scan, switches filters, and saves to vault", async () => {
  const app = await open("./App.tsx");
  await app.press("id:onboarding-skip");

  await app.press("id:home-smart-scan");
  expect(app.texts()).toContain("New Document Scan");

  await app.press("id:sample-scan-whiteboard");
  expect(app.texts()).toContain("4-Point Crop");
  expect(app.texts()).toContain("Enhance & Filter");

  await app.press("id:filter-bw");
  await app.press("id:scan-editor-save");
  expect(app.texts()).toContain("Sprint Architecture Whiteboard");
});

test("builds a valid multi-page PDF 1.4 binary", () => {
  const page: ScanPage = {
    id: "p1",
    originalUrl: "data:image/svg+xml;utf8,<svg/>",
    processedUrl: "data:image/svg+xml;utf8,<svg/>",
    width: 600,
    height: 820,
    byteSize: 1024,
    crop: FULL_CROP,
    rotation: 0,
    filter: "magic",
    brightness: 0,
    contrast: 0,
    eraseBoxes: [],
    ocrText: "Leafscan PDF Test Page",
  };
  const pdf = buildPdfBytes([page, { ...page, id: "p2" }], {
    pageSize: "a4",
    title: "Leafscan Unit Test",
    watermarkText: "OPEN SOURCE",
  });
  const text = new TextDecoder("latin1").decode(pdf);
  expect(text.startsWith("%PDF-1.4")).toBe(true);
  expect(text.includes("/Type /Catalog")).toBe(true);
  expect(text.includes("/Count 2")).toBe(true);
  expect(text.includes("OPEN SOURCE")).toBe(true);
  expect(text.trim().endsWith("%%EOF")).toBe(true);
});
