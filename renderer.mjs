import {material, software, sculpture} from './forms.mjs'

// Both paths sample the same reflected studio lights. The GPU interpolates
// texture coordinates across the mesh and the depth buffer handles crossings.
const vertex = `
attribute vec3 position, normal;
attribute float shade;
uniform mat3 rotate;
uniform float scale;
varying vec2 light;
varying float gain;
void main(){
  vec3 p = rotate * position;
  vec3 n = rotate * normal;
  light = .5 + .5 * (n.xy + p.xy * n.z / 14.);
  gain = shade * (.88 + .084 * p.z);
  gl_Position = vec4(p.xy * scale, -p.z * .15, 1. - p.z / 14.);
}
`

const fragment = `
precision mediump float;
uniform sampler2D studio;
varying vec2 light;
varying float gain;
void main(){
  gl_FragColor = vec4(texture2D(studio, light).rgb * gain, 1.);
}
`

function gpu(gl, texture) {
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const shader=gl.createShader(type)
    gl.shaderSource(shader,source)
    gl.compileShader(shader)
    gl.attachShader(program,shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.enable(gl.DEPTH_TEST)
  gl.enable(gl.CULL_FACE)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  for(const [name,length,offset] of [['position',3,0],['normal',3,12],['shade',1,24]]){
    const slot=gl.getAttribLocation(program,name)
    gl.enableVertexAttribArray(slot)
    gl.vertexAttribPointer(slot,length,gl.FLOAT,false,28,offset)
  }
  const rotate=gl.getUniformLocation(program,'rotate'), scale=gl.getUniformLocation(program,'scale')
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,texture.size,texture.size,0,gl.RGBA,
    gl.UNSIGNED_BYTE,new Uint8Array(texture.pixels.buffer))
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  for(const edge of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])
    gl.texParameteri(gl.TEXTURE_2D,edge,gl.CLAMP_TO_EDGE)
  let current
  return (mesh,rotation,zoom)=>{
    if(mesh!==current){
      gl.bufferData(gl.ARRAY_BUFFER,mesh.vertices,gl.STATIC_DRAW)
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.indices,gl.STATIC_DRAW)
      current=mesh
    }
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT)
    gl.uniformMatrix3fv(rotate,false,rotation)
    gl.uniform1f(scale,zoom)
    gl.drawElements(gl.TRIANGLES,mesh.indices.length,gl.UNSIGNED_SHORT,0)
  }
}

export function renderer(canvas) {
  const texture=material(), cache=new Map()
  let gl=null, draw, side=0
  try {
    gl=canvas.getContext('webgl',{alpha:true,antialias:true,powerPreference:'low-power'})
    if(gl)draw=gpu(gl,texture)
  } catch {
    // A canvas with a failed GL context needs a fresh surface for 2D.
    if(gl){
      const replacement=canvas.cloneNode(false)
      canvas.replaceWith(replacement)
      canvas=replacement
    }
    gl=null
  }
  const ctx=gl ? null : canvas.getContext('2d')
  if(!gl&&!ctx)return null
  function resize(){
    const width=canvas.getBoundingClientRect().width
    const pixels=Math.max(1,Math.min(gl?1440:570,Math.round(width*Math.min(devicePixelRatio||1,2))))
    if(side===pixels)return
    canvas.width=canvas.height=side=pixels
    if(ctx){
      const raster=software(side,side,texture)
      draw=(mesh,m,z)=>ctx.putImageData(new ImageData(raster(mesh,m,z),side,side),0,0)
    }
  }
  function render(index,rotation,scale){
    if(!cache.has(index))cache.set(index,sculpture(index,!gl))
    draw(cache.get(index),rotation,scale)
  }
  resize()
  return {canvas,resize,render,interval:gl?1000/45:1000/20,
    restore(){if(gl)draw=gpu(gl,texture)}}
}
