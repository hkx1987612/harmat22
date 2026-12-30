module.exports=({view,fast,option,replace})=>{
 require('./finish.cjs')({view,fast,option,replace});
 const park=(from,to)=>{view.park=replace(view.park,from,to)};
 const wall=require('./partition.cjs').toString();
 const surfaces=require('./surfaces.cjs').toString();
 const gate="  if(buildings.size!==4)throw Error('Missing buildings');";
 // Passing the whole Three namespace here would keep every unused export.
 park(gate,wall+`
 partitionWall({Group:T.Group,Mesh:T.Mesh,Box3:T.Box3,Vector3:T.Vector3,Sphere:T.Sphere,
   BufferGeometry:T.BufferGeometry,BufferAttribute:T.BufferAttribute},model.getObjectByName('Site_Perimeter'));
 `+gate);
 park(" return {name:'HarmatSharedMaps'};",` return {name:'HarmatSharedMaps',afterRoot(result){
   if(parser.json.meshes?.length===1)shareFinishes(parser,result.scene,commonFinishes.urls,sharedFinishes);
 }};`);
 park('let bitmapLoader,wantsFinishes=',surfaces+'\nconst sharedFinishes=new Map();\nlet bitmapLoader,wantsFinishes=');
 park(' let warmQueue=Promise.resolve();',' const uploaded=new WeakSet();\n let warmQueue=Promise.resolve();');
 park('if(tex?.isTexture&&tex.image?.width>=512)textures.add(tex);',
   'if(tex?.isTexture&&tex.image?.width>=512&&!uploaded.has(tex))textures.add(tex);');
 park('    renderer.initTexture(tex);','    renderer.initTexture(tex);uploaded.add(tex);');
 // On WebKit, keep the GPU busy without synchronously polling between
 // tiny batches. Yield for input and drain once before the first HD frame.
 park('   await shaders;\n   await drainUploads();',`   await shaders;
   const detailBatch=touchKit&&model.children.length===1&&keys.includes(model.children[0].name);
   if(!detailBatch)await drainUploads();`);
 park('     pixels=0;await drainUploads();',`     pixels=0;
     if(detailBatch)await yieldToInput();else await drainUploads();`);
 park("  }catch(err){\n   console.warn('Using regular shader startup',err);",
   "   if(detailBatch&&textures.size)await drainUploads();\n  }catch(err){\n   console.warn('Using regular shader startup',err);");
};
