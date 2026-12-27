// Everything the site uses from three.js, bundled into vendor/three.js.
// Rebuild after changing this file or the version:
//   npm i three@0.187.0 esbuild
//   npx esbuild vendor/three.entry.js --bundle --format=esm --minify --outfile=vendor/three.js
export * as TSL from 'three/tsl'
export {
  WebGPURenderer, Scene, PerspectiveCamera, Mesh, Group, InstancedMesh, Object3D,
  Color, Vector2, Vector3, Vector4, Quaternion, Matrix4, Euler, CatmullRomCurve3, Shape, Path,
  BufferGeometry, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, Float32BufferAttribute,
  BoxGeometry, PlaneGeometry, SphereGeometry, CylinderGeometry, RingGeometry, ExtrudeGeometry, CircleGeometry,
  DataTexture, Texture, TextureLoader, CanvasTexture, MeshBasicNodeMaterial,
  NoToneMapping, SRGBColorSpace, NoColorSpace, NearestFilter, LinearFilter, FloatType, RGBAFormat, UnsignedByteType,
  BackSide, DoubleSide, FrontSide, AdditiveBlending, NormalBlending, NoBlending, DynamicDrawUsage,
} from 'three/webgpu'
export { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
