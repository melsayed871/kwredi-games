// Everything the camera needs from Three.js, tree-shaken into santa/engine.js.
export {Group,Mesh,SkinnedMesh,Skeleton,Bone,Scene,Color,Vector2,Vector3,Matrix4,Quaternion,WebGLRenderer,OrthographicCamera,PerspectiveCamera,
  HemisphereLight,DirectionalLight,PMREMGenerator,NeutralToneMapping,
  MeshStandardMaterial,MeshPhysicalMaterial,MeshBasicMaterial,ShaderMaterial,DoubleSide,BackSide,AdditiveBlending,
  CatmullRomCurve3,TubeGeometry,SphereGeometry,BoxGeometry,TorusGeometry,LatheGeometry,CylinderGeometry,ConeGeometry,
  OctahedronGeometry,IcosahedronGeometry,PlaneGeometry,ExtrudeGeometry,Shape,Path,
  BufferGeometry,InstancedBufferGeometry,InstancedBufferAttribute,BufferAttribute,Float32BufferAttribute,
  Uint16BufferAttribute,CanvasTexture,DataTexture,RepeatWrapping,SRGBColorSpace,RGBAFormat,LinearFilter} from 'three';
export {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js';
