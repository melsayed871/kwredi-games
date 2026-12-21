// Estimate the position of a point on a textured surface. Match against the
// original view, never the rendered character or a chain of drifting templates.
'use strict';
function makeScenePin(branchOffset=0) {
  const mini = document.createElement('canvas');
  const g = mini.getContext('2d', { willReadFrequently: true });
  const side = 240;
  let width, height, reference, pose, samples, misses = 0;
  let dx = 0, dy = 0;
  const magnitude = p => Math.hypot(p.a, p.b);
  const project = (p, u, v) => ({ x: p.x + p.a*u - p.b*v, y: p.y + p.b*u + p.a*v });

  // Work on a small luminance image. A slight blur makes the two-pixel
  // search stride tolerant of sharp edges between samples.
  function luminance(frame) {
    g.drawImage(frame, 0, 0, width, height);
    const rgba = g.getImageData(0, 0, width, height).data;
    const luma = new Uint8Array(width * height);
    for (let i = 0, j = 0; i < luma.length; i++, j += 4) {
      luma[i] = (rgba[j] + 2*rgba[j+1] + rgba[j+2]) >> 2;
    }
    for (let i = 0; i < luma.length - width - 1; i++) {
      luma[i] = (luma[i] + luma[i+1] + luma[i+width] + luma[i+width+1]) >> 2;
    }
    return luma;
  }

  // Prefer corners to long unbroken edges. Collect features in different
  // parts of the patch so a moving foreground object cannot steer the group.
  function features(cx, cy) {
    const cells = new Map();
    // Nearby corners follow the object. Spread additional points across the
    // room so a person passing the pin cannot take the entire reference with them.
    for (let v = -105; v <= 105; v += 3) for (let u = -105; u <= 105; u += 3) {
      const x = cx + u, y = cy + v;
      if (x < 10 || y < 10 || x >= width-10 || y >= height-10) continue;
      let xx = 0, yy = 0, xy = 0;
      for (let j = -4; j <= 4; j += 2) for (let i = -4; i <= 4; i += 2) {
        const k = (y+j)*width + x+i;
        const gx = reference[k+1] - reference[k-1], gy = reference[k+width] - reference[k-width];
        xx += gx*gx; yy += gy*gy; xy += gx*gy;
      }
      const quality = (xx*yy - xy*xy) / (xx + yy + 1);
      if (quality < 650) continue;
      const near = Math.max(Math.abs(u), Math.abs(v)) <= 42;
      const key = near ? 3*Math.round(u/30) + Math.round(v/30)
        : 10 + Math.round(4*Math.atan2(v,u)/Math.PI);
      const rank = near ? quality / (1 + (u*u + v*v) / 800) : quality;
      if (!cells.has(key) || cells.get(key).rank < rank) cells.set(key, {u,v,rank});
    }
    const result = [];
    for (const f of [...cells.values()].sort((a,b) => b.rank - a.rank)) {
      if (result.some(q => Math.hypot(f.u-q.u, f.v-q.v) < 13)) continue;
      const values = [];
      for (let j = -8; j <= 8; j += 2) for (let i = -8; i <= 8; i += 2) {
        values.push(reference[(cy+f.v+j)*width + cx+f.u+i]);
      }
      const mean = values.reduce((s,n) => s+n, 0) / values.length;
      const norm = Math.sqrt(values.reduce((s,n) => s + (n-mean)**2, 0));
      if (norm > 65) result.push({ ...f, weights: Float32Array.from(values, n => (n-mean)/norm) });
    }
    return result;
  }

  // Search near the predicted point using zero-mean normalized correlation.
  // Warp the sampling grid to account for camera roll and change in distance.
  function match(img, f, offsets, margin, range) {
    const predicted = project(pose, f.u, f.v);
    const px = predicted.x + dx, py = predicted.y + dy, weights = f.weights;
    let best = 0.68, x, y;
    function score(i, j) {
      if (i < margin || j < margin || i >= width-margin || j >= height-margin) return -1;
      const base = j*width+i;
      let sum = 0, squares = 0, dot = 0;
      for (let k = 0; k < weights.length; k++) {
        const l = img[base + offsets[k]];
        sum += l; squares += l*l; dot += weights[k]*l;
      }
      const variance = squares - sum*sum / weights.length;
      return variance > 1800 ? dot / Math.sqrt(variance) : -1;
    }
    function search(cx, cy, radius, step) {
      for (let j = cy-radius; j <= cy+radius; j += step) for (let i = cx-radius; i <= cx+radius; i += step) {
        const s = score(i,j) - 0.00009*((i-px)**2 + (j-py)**2);
        if (s > best) { best = s; x = i; y = j; }
      }
    }
    search(Math.round(px), Math.round(py), range, 2);
    if (x === undefined) return null;
    search(x,y,2,1);
    const peak = score(x,y);
    const refine = (left,right) => {
      const curvature = 2*peak-left-right;
      return curvature > 0.005 ? Math.max(-0.5, Math.min(0.5, (right-left)/(2*curvature))) : 0;
    };
    return { u: f.u, v: f.v, x: x + refine(score(x-1,y),score(x+1,y)),
      y: y + refine(score(x,y-1),score(x,y+1)), quality: peak };
  }

  // Consensus over pairs rejects isolated mismatches. Refit the winning
  // translation, uniform scale and rotation using all agreeing landmarks.
  function estimate(matches) {
    if (!matches.length) return null;
    const ratio = magnitude(pose);
    let inliers = [], best = 0;
    function vote(p) {
      const scale = magnitude(p);
      if (scale < 0.4 || scale > 2.6 || Math.abs(scale/ratio - 1) > 0.22 ||
          Math.abs(p.b*pose.a-p.a*pose.b) > 0.28*ratio*scale) return;
      let confidence = 0;
      const group = matches.filter(m => {
        const q = project(p, m.u, m.v);
        const error = (m.x-q.x)**2 + (m.y-q.y)**2;
        if (error > 6.25) return false;
        confidence += m.quality - 0.04*error;
        return true;
      });
      if (confidence > best) { best = confidence; inliers = group; }
    }
    for (const m of matches) {
      const q = project(pose,m.u,m.v);
      vote({ ...pose, x: pose.x + m.x-q.x, y: pose.y + m.y-q.y });
      for (const n of matches) {
        const u = n.u-m.u, v = n.v-m.v, d = u*u+v*v;
        if (d < 300) continue;
        const a = ((n.x-m.x)*u + (n.y-m.y)*v)/d;
        const b = ((n.y-m.y)*u - (n.x-m.x)*v)/d;
        vote({ a, b, x: m.x-a*m.u+b*m.v, y: m.y-b*m.u-a*m.v });
      }
    }
    if (inliers.length < Math.min(3, samples.length)) return null;
    if (inliers.length === 1 && inliers[0].quality < 0.87) return null;
    const mean = key => inliers.reduce((s,m) => s + m[key], 0) / inliers.length;
    const x = mean('x'), y = mean('y'), u = mean('u'), v = mean('v');
    let dot = 0, cross = 0, length = 0;
    for (const m of inliers) {
      dot += (m.x-x)*(m.u-u) + (m.y-y)*(m.v-v);
      cross += (m.y-y)*(m.u-u) - (m.x-x)*(m.v-v);
      length += (m.u-u)**2 + (m.v-v)**2;
    }
    const a = length > 200 ? dot/length : pose.a, b = length > 200 ? cross/length : pose.b;
    return { a, b, x: x-a*u+b*v, y: y-b*u-a*v };
  }

  return (frame, pos) => {
    if (!pose) {
      const k = side / Math.min(frame.width, frame.height);
      width = mini.width = Math.round(frame.width*k);
      height = mini.height = Math.round(frame.height*k);
      reference = luminance(frame);
      const x = Math.round(pos.x*width), y = Math.round(pos.y*height);
      // Sample around the upper crown, keeping the pose origin at the
      // tree centre so rotation and zoom still project the base correctly.
      const shift=Math.min(Math.round(height*branchOffset),Math.max(0,y-30));
      samples = features(x,y-shift);
      for (const sample of samples) sample.v-=shift;
      if (!samples.length) return 'weak';
      pose = { x,y,a:1,b:0 };
      return 'locked';
    }
    const img = luminance(frame);
    const offsets = new Int32Array(81);
    let index = 0, margin = 0;
    for (let j = -8; j <= 8; j += 2) for (let i = -8; i <= 8; i += 2) {
      const x = Math.round(pose.a*i - pose.b*j), y = Math.round(pose.b*i + pose.a*j);
      offsets[index++] = y*width + x;
      margin = Math.max(margin, Math.abs(x), Math.abs(y));
    }
    const matches = samples.map(f => match(img, f, offsets, margin, misses ? 36 : 20)).filter(Boolean);
    const next = estimate(matches);
    if (!next) {
      dx = dy = 0; misses++;
      return 'lost';
    }
    dx = Math.max(-14, Math.min(14, (next.x-pose.x)*0.75));
    dy = Math.max(-14, Math.min(14, (next.y-pose.y)*0.75));
    pose = next; misses = 0;
    pos.x = pose.x/width; pos.y = pose.y/height;
    pos.zoom = magnitude(pose); pos.roll = Math.atan2(pose.b,pose.a);
    return 'locked';
  };
}
