import test from "node:test";
import assert from "node:assert/strict";
import { getPublicPortfolioWorks, validatePortfolioMediaSelection, type PortfolioMedia } from "../../src/domain/portfolio-media";

const image: PortfolioMedia = { url: "blob:image-1", kind: "image", name: "stage.jpg" };
const video: PortfolioMedia = { url: "blob:video-1", kind: "video", name: "show.mp4" };

test("public portfolio includes every saved work with photo or video regardless of featured selection", () => {
  const works = [
    { id: 1, featured: false, mediaItems: [image] },
    { id: 2, featured: false, mediaItems: [video] },
    { id: 3, featured: true, mediaItems: [] },
    { id: 4, featured: false },
  ];
  assert.deepEqual(getPublicPortfolioWorks(works).map((work) => work.id), [1, 2]);
});

test("public portfolio supports legacy single-media work records", () => {
  const works = [
    { id: 1, mediaUrl: "blob:legacy-image", mediaKind: "image" as const },
    { id: 2, mediaUrl: "blob:legacy-video", mediaKind: "video" as const },
    { id: 3, mediaUrl: "" },
  ];
  assert.deepEqual(getPublicPortfolioWorks(works).map((work) => work.id), [1, 2]);
});

test("portfolio work accepts one to three photo/video assets", () => {
  assert.equal(validatePortfolioMediaSelection([image]), null);
  assert.equal(validatePortfolioMediaSelection([image, video]), null);
  assert.equal(validatePortfolioMediaSelection([image, video, image]), null);
});

test("portfolio work rejects empty, over-limit and invalid media selections", () => {
  assert.match(validatePortfolioMediaSelection([]) ?? "", /minimal satu/);
  assert.match(validatePortfolioMediaSelection([image, video, image, video]) ?? "", /maksimal 3/);
  assert.match(validatePortfolioMediaSelection([{ ...image, url: " " }]) ?? "", /valid/);
});
