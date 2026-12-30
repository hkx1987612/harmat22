// Preserve the two original guardhouse cars. The new ramp turns under A2 on
// the driver's right; the flat landing is below the public walkway.
for(const [x,y,z,turn,pitch,finish] of [
 [-1.66,.028,-112.74,Math.PI,.039,0x35323b],
 [1.01,-2.16,-95.7,0,.1375,0x6d7881],
 [-3.23,-3.315,-83.12,-.95,0,0xdddeda]
]){
 car(0,0,false,finish,mesh=>{
  mesh.name='Madi_Saloon';
  mesh.position.set(x,y,z);
  mesh.rotation.set(Math.atan(pitch),turn,0);
  model.add(mesh);
 });
}
