// Closed parametric sweeps, in world coordinates. The same meshes and lighting
// work in the GPU renderer, the CPU fallback and the small directory previews.
const {PI, sin, cos, sqrt, max, min, pow, exp, hypot} = Math
const tau = 2*PI
const unit = ([x,y,z]) => {
  const r = hypot(x,y,z) || 1
  return [x/r,y/r,z/r]
}
const sub = (a,b) => [a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]

export const sizes = [.231,.246,.244,.241,.262]
export const poses = [
  [-.12,.32,-.38], [-.95, .13, -.53], [.02, .1, -.57],
  [-1.03, .36, -.28], [.33, -.25, .4]
]

// Column-major rotation, with independent camera pitch and yaw.
export function matrix(x,y,z) {
  const a=cos(x), b=sin(x), c=cos(y), d=sin(y), e=cos(z), f=sin(z)
  return new Float32Array([e*c,f*c,-d, e*d*b-f*a,f*d*b+e*a,c*b, e*d*a+f*b,f*d*a-e*b,c*a])
}

export function sculpture(which, small=false) {
  const vertices=[], indices=[]
  const parts = which===1 ? 6 : which===3 ? 4 : 1
  const rings = (small ? 132 : 252) / (parts>1 ? 2 : 1)
  const sides = parts>1 ? (small ? 24 : 52) : (small ? 80 : 160)
  function curve(t,layer) {
    switch(which) {
      case 0: // trefoil
        return [sin(t)+2*sin(2*t),cos(t)-2*cos(2*t),-1.16*sin(3*t)]
      case 1: { // stacked, rounded square contours
        const phi=t+.14*layer
        const r=(2.26-.065*layer*layer)/pow(sin(t)**4+cos(t)**4,.25)
        return [r*cos(phi),r*sin(phi),layer*.64]
      }
      case 2: // a lemniscate with clearance at its crossing
        return [2.7*cos(t),1.45*sin(2*t),1.13*sin(t)]
      case 3: { // floating leaves
        const phi=t+layer*.3
        const r=2.3+.34*cos(3*t)
        return [r*cos(phi),r*sin(phi),.53*sin(2*phi)+layer*.7]
      }
      default: {
        const r=2.15+.46*cos(5*t)
        return [r*cos(t),r*sin(t),.98*sin(5*t)]
      }
    }
  }
  for(let part=0;part<parts;part++){
    const layer=part-(parts-1)/2, first=vertices.length/7
    const coarse=Array.from({length:42},(_,i)=>curve(i*tau/42,layer))
    const rows=[]
    for(let u=0;u<rings;u++){
      const t=u*tau/rings, origin=curve(t,layer)
      const tangent=unit(sub(curve(t+.0001,layer),curve(t-.0001,layer)))
      const h=unit(cross(tangent,[0,0,1])), v=cross(tangent,h)
      const twist=parts>1 ? 0 : 2*t+(which===0 ? .45 : .5)*sin(3*t)
      const width=[.85,.62,.8,.78,.54][which]
      const height=[.62,.19,.55,.19,.46][which]
      // Low frequency occlusion near the other lobes of the same curve.
      let sh=0,sv=0
      for(const point of coarse){
        const ray=sub(point,origin), dist=dot(ray,ray)
        if(dist>1.7){
          const weight=1/(dist*dist)
          sh+=weight*dot(ray,h)
          sv+=weight*dot(ray,v)
        }
      }
      const row=[]
      for(let j=0;j<sides;j++){
        const angle=tau*j/sides
        const rib=parts>1 ? 0 : 0.5+0.5*cos(12*angle)
        const r=1-.047*pow(rib,2)
        const a=width*cos(angle)*r, b=height*sin(angle)*r
        const hx=a*cos(twist)-b*sin(twist), vy=a*sin(twist)+b*cos(twist)
        const shade=max(.36,1-.31*max(0,hx*sh+vy*sv))*(1-.69*rib**4)
        row.push([origin[0]+hx*h[0]+vy*v[0],origin[1]+hx*h[1]+vy*v[1],origin[2]+hx*h[2]+vy*v[2],shade])
      }
      rows.push(row)
    }
    for(let i=0;i<rings;i++){
      const row=rows[i], prev=rows[(i+rings-1)%rings], next=rows[(i+1)%rings]
      for(let j=0;j<sides;j++){
        const k=(j+1)%sides
        const [x,y,z,shade]=row[j]
        const normal=unit(cross(sub(row[k],row[(j+sides-1)%sides]),sub(next[j],prev[j])))
        vertices.push(x,y,z,...normal,shade)
        const a=first+i*sides, b=first+((i+1)%rings)*sides
        indices.push(a+j,a+k,b+j, b+j,a+k,b+k)
      }
    }
  }
  if(vertices.length/7>65535)throw Error('Mesh exceeds 16-bit index budget')
  return {vertices:new Float32Array(vertices),indices:new Uint16Array(indices)}
}

// Studio lighting sampled by the view-space normal. The hard white strip,
// red edge and softbox are independent of canvas resolution.
export function material(size=384) {
  const pixels=new Uint8ClampedArray(size*size*4)
  for(let y=0;y<size;y++) for(let x=0;x<size;x++){
    let a=(x+.5)/size*2-1,b=(y+.5)/size*2-1
    const radius=max(1,hypot(a,b))
    a/=radius; b/=radius
    const c=sqrt(max(0,1-a*a-b*b))
    const u=2*c*a, v=2*c*b, w=2*c*c-1
    const rim=(1-c)**2.5
    const top=max(0,-.42*a+.79*b+.42*c)
    const fill=max(0,.7*a-.6*b+.22*c)
    const strip=exp(-((v+.33*u-.6)**2)*64)*max(0,.73-.55*u+.4*w)
    const shine=exp(-((v+.33*u-.68)**2)*890)*max(0,.52-.72*u+.36*w)
    const side=exp(-((u-.21*v-.82)**2)*145)*max(0,w+.22)
    const bounce=exp(-((v-.24*u+.64)**2)*27)*max(0,.48+u*.52)
    const edge=exp(-((c-.23)**2)*94)
    const i=(y*size+x)*4
    pixels[i]=20+212*top**1.36+148*fill**1.55+131*strip+215*shine+189*side+138*bounce+221*rim+120*edge
    pixels[i+1]=1+12*top+4*fill+62*strip+212*shine+80*side+18*bounce+36*rim+55*edge
    pixels[i+2]=5+6*top+8*fill+46*strip+175*shine+76*side+11*bounce+21*rim+12*edge
    pixels[i+3]=255
  }
  return {pixels,size}
}

export function software(width,height,texture) {
  const color=new Uint8ClampedArray(width*height*4),depth=new Float32Array(width*height)
  const {size,pixels}=texture
  let projected=new Float32Array(0)
  return function draw(mesh,rotation,scale) {
    const {vertices:src,indices:ids}=mesh, m=rotation
    const fov=min(width,height)*.5*scale
    if(projected.length<src.length)projected=new Float32Array(src.length)
    const pts=projected
    depth.fill(-Infinity)
    color.fill(0)
    for(let i=0;i<src.length;i+=7){
      const x=src[i],y=src[i+1],z=src[i+2]
      const X=m[0]*x+m[3]*y+m[6]*z,Y=m[1]*x+m[4]*y+m[7]*z,Z=m[2]*x+m[5]*y+m[8]*z
      const a=src[i+3],b=src[i+4],c=src[i+5]
      const nz=m[2]*a+m[5]*b+m[8]*c
      const k=1/(1-Z/14)
      pts[i]=width*.5+X*k*fov
      pts[i+1]=height*.5-Y*k*fov
      pts[i+2]=Z
      pts[i+3]=(m[0]*a+m[3]*b+m[6]*c+nz*X/14)*.5+.5
      pts[i+4]=(m[1]*a+m[4]*b+m[7]*c+nz*Y/14)*.5+.5
      pts[i+5]=src[i+6]*(.88+.084*Z)
    }
    for(let i=0;i<ids.length;i+=3){
      const a=ids[i]*7,b=ids[i+1]*7,c=ids[i+2]*7
      const x0=pts[a],y0=pts[a+1],x1=pts[b],y1=pts[b+1],x2=pts[c],y2=pts[c+1]
      const area=(x1-x0)*(y2-y0)-(y1-y0)*(x2-x0)
      if(area>=-1e-7)continue
      const l=max(0,Math.ceil(min(x0,x1,x2))),r=min(width-1,Math.floor(max(x0,x1,x2)))
      const t=max(0,Math.ceil(min(y0,y1,y2))),d=min(height-1,Math.floor(max(y0,y1,y2)))
      const au=(y1-y2)/area,av=(x2-x1)/area,bu=(y2-y0)/area,bv=(x0-x2)/area
      for(let y=t;y<=d;y++){
        let u=au*(l-x2)+av*(y-y2),v=bu*(l-x2)+bv*(y-y2)
        for(let x=l;x<=r;x++,u+=au,v+=bu){
          const w=1-u-v
          if(u<-.00001||v<-.00001||w<-.00001)continue
          const j=y*width+x,z=u*pts[a+2]+v*pts[b+2]+w*pts[c+2]
          if(z<=depth[j])continue
          depth[j]=z
          const s=min(size-1,max(0,(size*(u*pts[a+3]+v*pts[b+3]+w*pts[c+3]))|0))
          const q=min(size-1,max(0,(size*(u*pts[a+4]+v*pts[b+4]+w*pts[c+4]))|0))
          const idx=(q*size+s)*4,lum=u*pts[a+5]+v*pts[b+5]+w*pts[c+5]
          color[4*j]=pixels[idx]*lum
          color[4*j+1]=pixels[idx+1]*lum
          color[4*j+2]=pixels[idx+2]*lum
          color[4*j+3]=255
        }
      }
    }
    return color
  }
}
