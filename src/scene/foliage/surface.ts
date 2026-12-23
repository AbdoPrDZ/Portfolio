import { DoubleSide, MeshLambertMaterial, Vector2 } from "three";
import { plantPicture } from "@/scene/pictures";
import { lit, type Where } from "@/scene/sky/air";
import { opens } from "@/scene/surfaces";
import { ATLAS } from "./atlas";

/** Shared by all plants: the time for the wind, and how strong it is. */
export const wind = { uTime: { value: 0 }, uWind: { value: 0 } };

/** Left of this in the picture are leaves, and right of it bark. No point of a shape is on it. */
const LEAVES = ((ATLAS.twig * 2 + 3) / ATLAS.width).toFixed(4);

/** And right of this a white corner: tall grass has only the colour of its points. */
const PLAIN = ((ATLAS.width - ATLAS.white) / ATLAS.width).toFixed(4);

/** How high the eyes look for the middle of a plant, in metres: something between a tree and a bush. */
const MIDDLE = "3.0";

/**
 * Leaves and bark. The light falls on both sides of a leaf in the same way, and what comes from behind shines
 * through it. Far away, where the picture gets small, the leaves are made a little larger, or the trees would thin.
 */
export function plantSurface(where: Where) {
  const material = new MeshLambertMaterial({
    map: plantPicture().texture,
    vertexColors: true,
    side: DoubleSide,
    alphaTest: 0.4,
    alphaToCoverage: true,
  });
  return lit(material, where, {
    name: "plant",
    clear: true,
    isThin: true,
    more(shader) {
      Object.assign(shader.uniforms, wind, {
        uPoints: { value: new Vector2(ATLAS.width, ATLAS.height) },
      });
      shader.vertexShader = shader.vertexShader
        .replace(
          "#include <common>",
          "#include <common>\nuniform float uTime; uniform float uWind;",
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          #ifdef USE_BATCHING
          if (uv.x < ${LEAVES}) {
            // Twigs on the other side of a crown are behind all others: they are made so small that they are gone.
            // All points of a twig must agree on it, so the middle of the plant decides.
            vec3 middle = (batchingMatrix * vec4(0.0, ${MIDDLE}, 0.0, 1.0)).xyz;
            vec3 looks = normalize(mat3(batchingMatrix) * normal);
            if (dot(looks, normalize(cameraPosition - middle)) < -0.25) transformed = vec3(0.0);
          }
          if (uWind > 0.0) {
            // The whole tree leans with the wind, and its leaves tremble.
            vec2 stands = batchingMatrix[3].xz;
            float gust = sin(uTime * 0.7 + dot(stands, vec2(0.05, 0.07)));
            float high = max(transformed.y - 0.4, 0.0);
            transformed.x += uWind * high * high * 0.0022 * (gust + 0.35 * sin(uTime * 1.9 + stands.y));
            transformed.z += uWind * high * high * 0.0012 * sin(uTime * 1.1 + stands.x);
            float leaf = (step(uv.x, ${LEAVES}) + step(${PLAIN}, uv.x) * step(0.1, position.y)) * uWind * 0.03;
            transformed += leaf * sin(uTime * vec3(2.9, 3.7, 3.3) + position.zxy * 2.6 + stands.xyx);
          }
          #endif`,
        );
      shader.fragmentShader = (
        where === "outside" ? opens(shader.fragmentShader) : shader.fragmentShader
      )
        .replace("#include <common>", "#include <common>\nuniform vec2 uPoints;")
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          {
            vec2 across = dFdx(vMapUv) * uPoints;
            vec2 down = dFdy(vMapUv) * uPoints;
            float small = max(0.5 * log2(max(dot(across, across), dot(down, down))), 0.0);
            diffuseColor.a = min(diffuseColor.a * (1.0 + small * 0.28), 1.0);
            // The leaves in the photos are greener than leaves in a landscape are.
            float grey = dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1));
            diffuseColor.rgb = mix(vec3(grey), diffuseColor.rgb, 0.8);
          }`,
        )
        .replace(
          "#include <normal_fragment_begin>",
          `float faceDirection = 1.0;
          vec3 normal = normalize(vNormal);
          vec3 nonPerturbedNormal = normal;`,
        )
        .replace(
          "#include <lights_fragment_maps>",
          `#if NUM_DIR_LIGHTS > 0
          if (vMapUv.x < ${LEAVES} || vMapUv.x > ${PLAIN}) {
            float against = max(dot(-normalize(vViewPosition), directLight.direction), 0.0);
            float behind = max(-dot(normal, directLight.direction), 0.0);
            reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.86, 0.92, 0.5) * directLight.color
              * (0.2 * behind + 0.3 * against * against * against);
          }
          #endif
          #include <lights_fragment_maps>`,
        );
    },
  });
}
