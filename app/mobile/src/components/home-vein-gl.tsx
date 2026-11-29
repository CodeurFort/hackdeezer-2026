// Eugene's banner (29 November): the five layers of the skeleton as veins of ore, drawn by one GL shader, lit by how close
// the playing song is on each layer and pulsing with its preview's sound. It draws only while music plays (a frame at
// most every 30 ms), and stops at rest, in the background and when motion is reduced. Loaded by home-vein-canvas.
import { GLView, type ExpoWebGLRenderingContext } from 'expo-gl';
import { useEffect, useMemo, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import type { Track } from '@/lib/deezer';
import { LAYERS } from '@/lib/priorities';
import { useStore } from '@/lib/store';

import { veinStrength } from './home-vein-strength';
import { previewEnergy, stepVeinFlex } from './preview-energy';

const FRAGMENT = `
precision mediump float;
uniform vec2 size;
uniform float energy;
uniform float flex;
uniform vec4 levels;
uniform float tempo;

float ore(vec2 p, float height, float bend, float phase, float level) {
  float ridge = height + sin(p.x * 5.0 + phase) * bend + sin(p.x * 13.0 + phase) * 0.024;
  float d = abs(p.y - ridge);
  float fine = exp(-d * 140.0);
  float glow = exp(-d * (28.0 - energy * 5.0));
  return (fine * 0.58 + glow * 0.42) * (0.08 + 0.28 * level + energy * (0.22 + 0.14 * level));
}

void main() {
  vec2 p = gl_FragCoord.xy / size;
  vec3 color = mix(vec3(0.09, 0.04, 0.16), vec3(0.27, 0.09, 0.42), smoothstep(0.0, 1.0, p.x));
  float light = smoothstep(0.0, 0.95, p.x) * 0.85 + 0.15;
  // Rotate only the teal vein around its midpoint, correcting for the banner's aspect ratio.
  vec2 pivot = vec2(0.5, 0.734);
  vec2 aspect = vec2(size.x / size.y, 1.0);
  vec2 q = (p - pivot) * aspect;
  float c = cos(flex * 0.10);
  float s = sin(flex * 0.10);
  vec2 teal = pivot + (mat2(c, s, -s, c) * q) / aspect;
  color += light * (
    vec3(0.18, 0.77, 0.71) * ore(teal, 0.82, 0.16, 1.4, levels.x) +
    vec3(0.24, 0.35, 1.00) * ore(p, 0.63, 0.18, 3.1, levels.y) +
    vec3(0.64, 0.22, 1.00) * ore(p, 0.43, 0.27, 0.6, levels.z) +
    vec3(1.00, 0.36, 0.54) * ore(p, 0.24, 0.15, 2.8, levels.w) +
    vec3(1.00, 0.62, 0.26) * ore(p, 0.09, 0.14, 4.0, tempo)
  );
  gl_FragColor = vec4(color, 1.0);
}`;

type Draw = (strengths: number[], energy: number, flex: number) => void;
export type VeinProps = { track: Track | null; playing: boolean };

function makeDraw(gl: ExpoWebGLRenderingContext): Draw | undefined {
  const vertex = gl.createShader(gl.VERTEX_SHADER);
  const fragment = gl.createShader(gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) {
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    if (program) gl.deleteProgram(program);
    return;
  }
  gl.shaderSource(vertex, 'attribute vec2 point; void main() { gl_Position = vec4(point, 0.0, 1.0); }');
  gl.shaderSource(fragment, FRAGMENT);
  gl.compileShader(vertex);
  gl.compileShader(fragment);
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return; // The banner's gradient remains if the shader is unavailable.
  }

  const buffer = gl.createBuffer();
  if (!buffer) {
    gl.deleteProgram(program);
    return;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.useProgram(program);
  const point = gl.getAttribLocation(program, 'point');
  gl.enableVertexAttribArray(point);
  gl.vertexAttribPointer(point, 2, gl.FLOAT, false, 0, 0);
  const size = gl.getUniformLocation(program, 'size');
  const levels = gl.getUniformLocation(program, 'levels');
  const tempo = gl.getUniformLocation(program, 'tempo');
  const amplitude = gl.getUniformLocation(program, 'energy');
  const flexUniform = gl.getUniformLocation(program, 'flex');

  return ([scale, chords, bass, rhythm, speed], energy, flex) => {
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    if (!width || !height) return;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(size, width, height);
    gl.uniform4f(levels, scale, chords, bass, rhythm);
    gl.uniform1f(tempo, speed);
    gl.uniform1f(amplitude, energy);
    gl.uniform1f(flexUniform, flex);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.endFrameEXP();
  };
}

export default function Veins({ track, playing }: VeinProps) {
  const [draw, setDraw] = useState<Draw>();
  const reduced = useReducedMotion();
  const { listenToPreviewSamples } = useStore();
  const similarities = playing ? track?.similarites : undefined;
  const trackId = track?.id;
  const strengths = useMemo(() => LAYERS.map(({ id }) => veinStrength(similarities, id) ?? 0), [similarities]);
  useEffect(() => {
    if (!draw) return;
    draw(strengths, 0, 0);
    if (reduced || !playing || trackId === undefined) return;

    let frame = 0;
    let energy = 0;
    let target = 0;
    let flex = { bend: 0, drive: 0 };
    let hit = 0;
    let trebleBed = 0;
    let sampleAt = 0;
    let lastDraw = -Infinity;
    const tick = () => {
      const now = performance.now();
      if (now - sampleAt > 180) target = hit = trebleBed = 0;
      if (now - lastDraw >= 30) {
        energy += (target - energy) * (target > energy ? 0.72 : 0.35);
        if (energy < 0.004) energy = 0;
        flex = stepVeinFlex(flex, now - lastDraw, hit);
        lastDraw = now;
        hit = 0;
        draw(strengths, energy, flex.bend);
      }
      frame = energy || target || flex.bend || flex.drive || hit ? requestAnimationFrame(tick) : 0;
    };
    const stop = listenToPreviewSamples(({ channels }, volume) => {
      const now = performance.now();
      const { level, treble } = previewEnergy(channels, volume);
      if (now - sampleAt > 180) trebleBed = 0;
      target = level;
      // Pop on new treble hits, not on sustained bright notes.
      hit = Math.max(hit, Math.min(1, Math.max(0, treble - trebleBed - 0.045) * 3.2));
      trebleBed += (treble - trebleBed) * (1 - Math.exp(-(now - sampleAt) / 140));
      sampleAt = now;
      if (!frame && (target || hit)) frame = requestAnimationFrame(tick);
    });
    return () => {
      stop();
      cancelAnimationFrame(frame);
    };
  }, [draw, listenToPreviewSamples, playing, reduced, strengths, trackId]);

  return <GLView style={StyleSheet.absoluteFill} pointerEvents="none" accessible={false} msaaSamples={0} onContextCreate={(gl) => {
    const render = makeDraw(gl);
    setDraw(() => render);
  }} />;
}
