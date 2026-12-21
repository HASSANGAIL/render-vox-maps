import React from "react";
import { Composition } from "remotion";
import { VoxShort, calculateVoxMetadata } from "./vox/VoxShort.tsx";
import { StickStory, calculateStickMetadata } from "./stick/StickStory.tsx";

export const Root: React.FC = () => (
  <>
    {/* Vox map explainer template. Real videos come in through --props (see render-vox.mjs);
        the default below is only a small preview so the Studio has something to show. */}
    <Composition
      id="VoxShort"
      component={VoxShort}
      durationInFrames={300}
      fps={30}
      width={1080}
      height={1920}
      calculateMetadata={calculateVoxMetadata}
      defaultProps={{
        voiceFile: null,
        video: {
          id: "preview",
          title: "Template preview",
          fps: 30,
          width: 1080,
          height: 1920,
          lines: [
            {
              text: "Toronto sits further south than Seattle.",
              scene: {
                type: "map",
                plate: "preview",
                regions: [{ id: "CAN", fill: "yellow" }],
                pins: [
                  { name: "Toronto", at: [-79.422, 43.7019], hot: true },
                  { name: "Seattle", at: [-122.3419, 47.5719], hot: false },
                ],
                label: "43.7° N",
                latline: true,
                zoom: [1.0, 1.15],
                onscreen: "TORONTO: · FURTHER SOUTH",
                sfx: "pop",
              },
            },
            {
              text: "They are about three thousand kilometres apart.",
              scene: {
                type: "map",
                plate: "preview",
                regions: [],
                pins: [],
                counter: { from: 0, to: 3330, unit: "km", approx: true },
                route: true,
                zoom: [1.15, 1.0],
                onscreen: "3,330 km APART",
                sfx: "tick",
              },
            },
            { text: "Follow for more.", scene: { type: "end", onscreen: "FOLLOW FOR MORE", sfx: "whoosh" } },
          ],
        },
        timing: {
          duration: 10,
          lines: [
            {
              i: 0,
              start: 0,
              end: 3.6,
              words: [
                { w: "Toronto", start: 0.1, end: 0.6 },
                { w: "sits", start: 0.6, end: 0.9 },
                { w: "further", start: 0.9, end: 1.4 },
                { w: "south", start: 1.4, end: 1.9 },
                { w: "than", start: 1.9, end: 2.2 },
                { w: "Seattle.", start: 2.2, end: 3.0 },
              ],
            },
            {
              i: 1,
              start: 4,
              end: 7.4,
              words: [
                { w: "They", start: 4.0, end: 4.3 },
                { w: "are", start: 4.3, end: 4.5 },
                { w: "about", start: 4.5, end: 4.9 },
                { w: "three", start: 4.9, end: 5.3 },
                { w: "thousand", start: 5.3, end: 5.9 },
                { w: "kilometres", start: 5.9, end: 6.6 },
                { w: "apart.", start: 6.6, end: 7.2 },
              ],
            },
            { i: 2, start: 8, end: 9.2, words: [] },
          ],
        },
      }}
    />
    {/* Stick-man story template. Real videos come in through --props (render-stick.mjs). */}
    <Composition
      id="StickStory"
      component={StickStory}
      durationInFrames={300}
      fps={30}
      width={1080}
      height={1920}
      calculateMetadata={calculateStickMetadata}
      defaultProps={{
        voiceFile: null,
        video: {
          id: "stick-preview",
          kind: "stick",
          series: { part: 1, of: 2 },
          lines: [
            { text: "Every airliner carries a black box.", pose: "hold", prop: { kind: "box", color: "flip" }, label: "THE BLACK BOX" },
            { text: "It's bright orange.", pose: ["shocked", "point"], prop: { kind: "box", color: "orange", sonar: true } },
          ],
        },
        timing: {
          duration: 10,
          lines: [
            { i: 0, start: 0, end: 4, words: [{ w: "Every", start: 0.1, end: 0.4 }, { w: "airliner", start: 0.4, end: 1.0 }, { w: "carries", start: 1.0, end: 1.4 }, { w: "a", start: 1.4, end: 1.5 }, { w: "black", start: 1.5, end: 1.9 }, { w: "box.", start: 1.9, end: 2.4 }] },
            { i: 1, start: 5, end: 9, words: [{ w: "It's", start: 5.1, end: 5.4 }, { w: "bright", start: 5.4, end: 5.9 }, { w: "orange.", start: 5.9, end: 6.6 }] },
          ],
        },
      }}
    />
  </>
);
