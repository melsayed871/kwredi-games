# Papa Noël camera effect

The original model in actor.js is generated at load time with rigid joint groups and four shared materials. The original generated texture atlas noel.png supplies the face, clothes, sleeve and boots. It faces +Z in centimetres. Santa has one fixed costume. The camera uses Hug, Giant, Wave, Gift toss, Dance, Snow and Hearts. The other motions in the standalone inspector are joint tests. There is no combat or collider simulation in the camera.

The renderer uses Three.js 0.180.0 (THREE-LICENSE.txt). To rebuild engine.js install that version and esbuild 0.27.3 in a scratch folder, copy scripts/santa_engine.mjs there and bundle with esbuild --bundle --minify --format=esm. Run scripts/bake_santa.cjs with Playwright, sharp and a local server on port 8241 to regenerate the transparent fallback frames. Slower devices play these frames instead of continuously rendering WebGL.

vision.js is the unmodified vision_bundle.cjs from @mediapipe/tasks-vision 0.10.22-rc.20250304 (Google, Apache 2.0, APACHE-LICENSE.txt). pose.js loads the matching WASM runtime from jsDelivr and Pose Landmarker Lite from Google when Santa is enabled or a tree is detected. Frames, pose points and masks stay in memory on the device. The fallback uses a tapped shoulder position. Only one guest is tracked. The camera uses image landmarks and does not estimate full 3D depth.

Use scripts/test_trees.cjs with private fixtures outside the repository. For CHECK_SANTA=1 the fixture directory must also contain the Google MediaPipe test image pose.jpg, pose_landmarker_lite.task as pose.task and the matching npm package in deps/node_modules. The test routes intercepted downloads to these local files.
