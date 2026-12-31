import * as T from './three.min.js?v=2';

// Orthographic depth gives a fixed ratio between pixels and metres. Gather
// nearby surfaces in view space to ground the feet and shade joints as they
// move. One depth buffer and one full-screen pass, no history while dragging.
export function contactPass(renderer) {
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    samples:Math.min(renderer.capabilities.maxSamples,4),
    colorSpace:T.SRGBColorSpace
  });
  const screen=new T.Scene(), flat=new T.OrthographicCamera(-1,1,1,-1,0,2);
  flat.position.z=1;
  const uniforms={
    beauty:{value:target.texture}, surface:{value:target.depthTexture},
    pixel:{value:new T.Vector2()}, scaleZ:{value:1}, radius:{value:1}
  };
  const shade=new T.ShaderMaterial({
    uniforms, depthWrite:false, depthTest:false, blending:T.NoBlending,
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D beauty, surface;
      uniform vec2 pixel;
      uniform float scaleZ, radius;
      float depth(vec2 delta){return texture2D(surface,coord+delta*pixel).r;}
      vec3 tangent(vec2 axis, float center){
        float a=center-depth(axis), b=depth(-axis)-center;
        return vec3(axis,(abs(a)<abs(b)?a:b)*scaleZ);
      }
      void main(){
        vec4 image=texture2D(beauty,coord);
        float z=depth(vec2(0.));
        vec3 n=normalize(cross(tangent(vec2(1.,0.),z),tangent(vec2(0.,1.),z)));
        float start=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.283;
        vec2 ray=vec2(cos(start),sin(start));
        float sum=0.,shadow=0.,count=0.;
        for(int i=0;i<28;i++){
          float t=(float(i)+.5)/28.;
          vec2 d=floor(ray*(1.1+radius*t*t)+.5);
          vec2 tap=coord+d*pixel;
          if(image.a<.39){
            float mask=texture2D(beauty,coord+ray*radius*t*.72*pixel).a;
            if(mask<.39){shadow+=mask;count+=1.;}
          }
          vec3 offset=vec3(d,(z-depth(d))*scaleZ);
          float len=length(offset);
          if(all(greaterThan(tap,vec2(0.))) && all(lessThan(tap,vec2(1.))))sum+=max(0.,dot(n,offset)/max(len,.001)-.077)*(1.-smoothstep(radius*.23,radius*1.65,len));
          ray=mat2(-.73737,.67549,-.67549,-.73737)*ray;
        }
        if(count>0.){
          image.a=shadow/count;
          image.rgb=image.a*vec3(.065,.045,.035);
        }
        float ao=z<1.?min(.79,sum*.077):0.;
        // Discard unreliable depth derivatives on the four viewport edges.
        vec2 edge=min(coord,1.-coord)/pixel;
        ao*=smoothstep(1.,4.,min(edge.x,edge.y));
        float alpha=image.a+(1.-image.a)*ao;
        vec3 rgb=(image.rgb*(1.-ao)+vec3(.031,.025,.021)*ao)/max(alpha,.001);
        gl_FragColor=vec4(rgb,alpha);
        #include <colorspace_fragment>
      }
    `
  });
  screen.add(new T.Mesh(new T.PlaneGeometry(2,2),shade));
  return function draw(scene,camera) {
    const {width,height}=renderer.domElement;
    target.setSize(width,height);
    renderer.setRenderTarget(target);
    renderer.render(scene,camera);
    renderer.setRenderTarget(null);
    uniforms.pixel.value.set(1/width,1/height);
    uniforms.scaleZ.value=(camera.far-camera.near)*height/(camera.top-camera.bottom);
    uniforms.radius.value=Math.min(width,height)*.078;
    renderer.render(screen,flat);
  };
}
