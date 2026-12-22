# Papa Noël camera effect

The original model in actor.js is generated at load time with rigid joint groups. Fur, hair and beard grow in thin layers from the white parts of the costume. Blinks, glances and laughter bend how the face is read from the atlas. The gloves are one skinned mesh with sixteen bones (hand.bin), modelled and bound by scripts/bake_hand.mjs. Finger poses are listed in `grips`. The original generated texture atlas noel.png supplies the face, clothes, sleeve and boots. It faces +Z in centimetres. Santa has one fixed costume. The camera uses Auto, Behind, Beside, Sit, Hug, Giant, Wave, Gift toss, Dance, Snow and Hearts. The other motions in the standalone inspector are joint tests. There is no combat or collider simulation in the camera.

The renderer uses Three.js 0.188.0 (THREE-LICENSE.txt). To rebuild engine.js install that version and esbuild 0.28.2 in a scratch folder, copy scripts/santa_engine.mjs there and bundle with esbuild --bundle --minify --format=esm. Run scripts/bake_santa.cjs with Playwright, sharp and a local server on port 8241 to regenerate the transparent fallback frames. Slower devices play these frames instead of continuously rendering WebGL.

vision.js is the unmodified vision_bundle.cjs from @mediapipe/tasks-vision 1.5.0 (Google, Apache 2.0, APACHE-LICENSE.txt). The matching WASM runtime loads from jsDelivr, and the Face Landmarker, Pose Landmarker Lite and BlazeFace Short Range models load from Google. When you change the version, change it in faces.js, pose.js and sw.js together.

From version 1.0 this library reports usage metrics to Google by default, and its notice makes the publisher responsible for consent. local.js answers those reports inside the worker so none is sent. Keep it loaded before vision.js. privacy.html relies on it.

## Standing behind people

- pose.js runs two networks. The outline model (selfie.tflite, Google MediaPipe Selfie Segmentation, Apache 2.0, with the task metadata block added) refreshes the cut-out many times a second. The body model runs a few times a second for shoulders, feet, gestures and small people in groups.
- matte.js follows the people and the room between those answers and redraws the edge on the live picture with a small WebGL pass. It also replaces the wall colour in edge pixels. In a selfie the guest carries the phone, so the people are searched for where they were first and only then where the room went. scripts/test_matte.cjs checks both, including a fast turn, with Node alone.
- effect.js frames Santa from the guest's own face when feet are out of the picture. In a wide shot he moves with the room, then eases back to the guest. In a selfie he stays with the guest and the room only tugs at him. He picks the side from the guest's head, changes it only after a second without space, steps out of the frame to do so, takes the light level, colour cast and direction from the picture, and is dimmed softly along the guest's outline.
- In every mode except Beside he stands behind the guest with a hand on each shoulder he can reach. `findShoulders` reads the top edge of both shoulders from the cut-out, so it works with thick coats, with a shoulder partly out of the picture and without body joints. The arms solve to those points in 3D with the elbow low and behind, so no sleeve stands up beside a face. The gloves, and the fur cuffs where they show, are drawn again over the guest, clipped to their outline.
- If the body and face models see nobody, the worker reads head and shoulders from the outline alone. A tracker that stops answering, or sees nobody for a while, is replaced once by the other route (worker or hidden page).
- `tidy` in pose.js keeps only the part of a close outline the model is sure of, with a margin for hair. It drops faint ghosts such as a dark panel or a window beside the head, and fills small holes.
- In wide shots with small people the body masks cut the guests out instead of the outline model, which can mistake a wall drawing or a poster for a person. There he is sized from the guest's eyes, shoulders and legs, whichever measures largest, so a bowed head or a seated guest does not change his size.
- Santa is drawn at the zoom he is shown at. A slow phone first gets fewer strands and pixels, then the baked frames. close.webp is the baked head and chest for selfies and embrace.webp the baked hug, with the gloves again on their own in the lower half.

## Santa's face

- The `read` block in actor.js bends the front portrait as it is read: eyelids, eyebrows, lips, jaw and cheeks. The positions in it are pixels of the 1254 pixel portrait, so measure them again if the portrait changes.
- `faces` lists the expressions (grin, warm, calm, laugh, wink, brow, wow, kiss, shy). `express` moves between them, `blinkAt` adds the blinks, and a trick can ask for its own. With a lens on, he answers a wink, an open mouth or a smile.
- Saved photos use the grin with open eyes. Run scripts/bake_santa.cjs after any change here so the fallback frames match.

## Tree lights

- trees.js turns the lights on at once for a strong match. A weaker one must repeat in the same place first, so a plain wall does not get lights. scripts/test_tree_votes.cjs checks this with Node alone.

## Lenses

- faces.js runs in a worker. It returns a 3D head matrix, 478 points and a few expression scores. It uses the GPU where that is fast and correct and the CPU otherwise. Apple mobile devices always use the CPU because of WebKit GPU crashes with this library.
- track.js aims, lifts, steadies and predicts. The stock detector misses faces narrower than about a fifth of a 9:16 frame, so groups and distant guests get a tighter crop. Every crop is converted to one full-frame camera. An adaptive filter removes jitter, and poses are carried forward to the frame being drawn.
- lenses.js models everything in centimetres on the canonical face (facemesh.js). An invisible head writes depth first so brims and glasses pass behind the real one. Fur is drawn in shells. Hat tails swing on a spring. Beards follow the jaw. Face paint is drawn in UV space and stretched over the live points.
- To add a lens, write a builder, add it to BUILD and LENSES, optionally add a PAINT entry, add its name to lensNames in camera.js and run scripts/bake_lenses.cjs for the picker thumbnails.
- camera-fx.js holds the colour looks, frame captions and animated lights. The frame artwork is modelled in scripts/frame_art.mjs with the same kit and rendered to frames/*.webp by scripts/bake_frames.cjs.
- Always pass the tracker its own canvas and start one tracker at a time. Without the first, Chrome on iPhone crashes the worker. Without the second, one of the two fails to load.
- On each release bump BUILD in update.js, version.json, the cache name in sw.js and the ?v= numbers together. Open tabs then refresh themselves when nobody is playing.

pose.js loads when Santa, a lens or a tree is used. Frames, points and masks stay in memory on the device. Auto uses headroom, shoulder spacing and visible hip and knee landmarks. Hand raises trigger a wave or snow after a short hold. The fallback uses a tapped shoulder position. The worker combines up to six pose masks and uses face positions to cover gaps when shoulders overlap. Faces too small for the dense model get a 3D hat from the eye line.

Use scripts/test_trees.cjs with private fixtures outside the repository. For CHECK_SANTA=1 the fixture directory must also contain the Google MediaPipe test image pose.jpg, pose_landmarker_lite.task as pose.task and the matching npm package in deps/node_modules. Add blaze_face_short_range.tflite as face.tflite to exercise the optional face detector and face_landmarker.task to exercise the lenses. The test routes intercepted downloads to these local files. For group checks, run scripts/test_groups.cjs with that fixture directory and the separate directory containing the two private portrait samples. Neither directory belongs in the published game.

scripts/test_track.cjs and scripts/test_santa_auto.cjs run with Node alone. test_track.cjs feeds synthetic heads with a known pose through track.js and checks accuracy, crops, jitter, lag and expressions.
