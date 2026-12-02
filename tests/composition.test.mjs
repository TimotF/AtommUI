import test from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp, h, ref } from 'vue';
import { renderToString } from '@vue/server-renderer';
import { AuFileDropzone, AuHelp, AuSwitch, AuRoot, AuMaterialPicker, AuMaterialThumbnail, AuHistoryControls, AuFieldGroups, AuFieldGroup, AuNumericField, AuSceneControls, AuOnboarding, AuOnboardingCard, useOnboarding, readOnboardingProgress, pendingOnboardingSteps, positionOnboarding, createAtommVuetify } from '../dist/atomm-ui.js';

async function render(children) {
  return renderToString(createSSRApp(() => h(AuRoot, {profile:'compact'}, () => children)).use(createAtommVuetify()));
}

test('grouped cards preserve full field associations and independent collapsed regions', async () => {
  const html = await render(h(AuFieldGroups, {}, () => [
    h(AuFieldGroup, {title:'Dimensions <img>', help:'Choose a width'}, () => h(AuNumericField,{id:'width',label:'Width',modelValue:'0,'})),
    h(AuFieldGroup, {title:'Options',collapsible:true,initialOpen:false}, () => 'Hidden settings'),
  ]));
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length,new Set(ids).size);
  assert.match(html,/role="group" aria-labelledby="au-group-/);
  assert.match(html,/aria-expanded="false"/);
  assert.match(html,/<div[^>]*class="au-group-content"[^>]*hidden/);
  assert.match(html,/for="width"/);
  assert.match(html,/value="0,"/);
  assert.ok(html.includes('Dimensions &lt;img&gt;')&&!html.includes('<img>'));
});

test('scene controls expose explosion only when supported and use separate IDs for each instance', async () => {
  const props={percent:100,label:'Zoom',zoomInLabel:'Closer',zoomOutLabel:'Further',recenterLabel:'Fit'};
  const basic = await render(h(AuSceneControls,props));
  assert.ok(!basic.includes('au-scene-explode'));
  const html = await render([h(AuSceneControls,{...props,explode:35,explodeLabel:'Explode'}),h(AuSceneControls,{...props,explode:0,explodeLabel:'Explode'})]);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length,new Set(ids).size);
  assert.match(html,/aria-valuenow="35"/);
  assert.ok(html.includes('35%')&&html.includes('100 %'));
  const disabled=await render(h(AuSceneControls,{...props,explode:35,explodeLabel:'Explode',disabled:true}));
  assert.match(disabled,/aria-disabled="true"/);
});

test('onboarding cards are nonmodal labelled dialogs with escaped consumer copy', async () => {
  const html=await render(h(AuOnboardingCard,{title:'Safe <img>',text:'<script>alert(1)</script>',label:'Tip',closeLabel:'Close',nextLabel:'Got it',hideLabel:'Hide'}));
  assert.match(html,/role="dialog"[^>]*aria-labelledby="au-tip-title-/);
  assert.ok(!html.includes('aria-modal="true"'));
  assert.ok(html.includes('Safe &lt;img&gt;')&&html.includes('&lt;script&gt;'));
  assert.ok(!html.includes('<img>')&&!html.includes('<script>'));
  const closed=await render(h(AuOnboarding,{root:null,step:null,open:false,label:'Tip',closeLabel:'Close',nextLabel:'Got it',hideLabel:'Hide'}));
  assert.ok(!closed.includes('au-onboarding-card'));
});

test('corrupt or future guide preferences never break the app or restore arbitrary state', () => {
  for(const raw of [null,'{','null','{}',JSON.stringify({version:2,completed:[],hidden:true}),JSON.stringify({version:1,completed:[3],hidden:false}),'x'.repeat(64_001)]) assert.deepEqual(readOnboardingProgress(raw),{version:1,completed:[],hidden:false});
  assert.deepEqual(readOnboardingProgress('{"version":1,"completed":["a","a","b"],"hidden":true}'),{version:1,completed:['a','b'],hidden:true});
  const steps=[{id:'a',target:'#a',title:'A',text:''},{id:'b',target:'#b',title:'B',text:'',available:false},{id:'c',target:'#c',title:'C',text:'',complete:true},{id:'a',target:'#duplicate',title:'Duplicate',text:''}];
  assert.deepEqual(pendingOnboardingSteps(steps,[]).map(step=>step.id),['a']);
  assert.deepEqual(pendingOnboardingSteps(steps,['a']),[]);
});

test('guide sessions keep completion, hiding and persistence independent per instance', async () => {
  let first,second;const saved=new Map();const storage={getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)};
  const steps=ref([{id:'a',target:'#a',title:'A',text:''},{id:'b',target:'#b',title:'B',text:''}]);
  const Host={setup(){first=useOnboarding(steps,{storage,storageKey:'first'});second=useOnboarding(steps,{storage,storageKey:'second'});return()=>h('div');}};
  await render(h(Host));
  first.restart();second.restart();assert.equal(first.current.value.id,'a');
  first.next();assert.equal(first.current.value.id,'b');assert.equal(second.current.value.id,'a');
  first.hide();assert.equal(first.current.value,null);assert.equal(second.hidden.value,false);
  first.resume();assert.equal(first.current.value.id,'b');first.next();assert.equal(first.current.value,null);
  assert.deepEqual(readOnboardingProgress(saved.get('first')).completed,['a','b']);
  first.restart();assert.equal(first.current.value.id,'a');
});

test('guide placement stays inside narrow viewports and rejects hidden or invalid targets', () => {
  for(const width of [320,390,1280]) for(const target of [{left:0,right:90,top:0,bottom:30},{left:width-80,right:width,top:650,bottom:700},{left:width/2-20,right:width/2+20,top:300,bottom:330}]) {
    const position=positionOnboarding(target,{width,height:720},240);
    assert.ok(position);assert.ok(position.left>=12);assert.ok(position.left+position.width<=width-12);assert.ok(position.top>=12&&position.top+240<=708);
  }
  for(const target of [{left:NaN,right:10,top:0,bottom:10},{left:10,right:0,top:0,bottom:10},{left:0,right:20,top:800,bottom:820}]) assert.equal(positionOnboarding(target,{width:390,height:720},200),null);
});

test('guide placement leaves room for the touch beacon on each side', () => {
  const cases = [
    {target: {left:20,right:80,top:200,bottom:240}, viewport:{width:720,height:800}, arrow:'left'},
    {target: {left:620,right:690,top:200,bottom:240}, viewport:{width:720,height:800}, arrow:'right'},
    {target: {left:24,right:288,top:8,bottom:28}, viewport:{width:320,height:800}, arrow:'top'},
    {target: {left:24,right:288,top:532,bottom:580}, viewport:{width:320,height:800}, arrow:'bottom'},
  ];
  for (const {target, viewport, arrow} of cases) {
    const height = 180;
    const position = positionOnboarding(target, viewport, height);
    assert.equal(position.arrow, arrow);
    const {left, top, width, beaconLeft, beaconTop} = position;
    const outside = left >= beaconLeft + 22 || left + width <= beaconLeft - 22 ||
      top >= beaconTop + 22 || top + height <= beaconTop - 22;
    assert.ok(outside, `card facing ${arrow} overlaps the beacon`);
    const outsideTarget = target.left >= beaconLeft + 22 || target.right <= beaconLeft - 22 ||
      target.top >= beaconTop + 22 || target.bottom <= beaconTop - 22;
    assert.ok(outsideTarget, `beacon overlaps the highlighted control when the card faces ${arrow}`);
    assert.ok(beaconLeft >= 22 && beaconLeft <= viewport.width - 22);
    assert.ok(beaconTop >= 22 && beaconTop <= viewport.height - 22);
  }
});

test('a long guide card scrolls below the highlighted preview in a short window', () => {
  const { top, maxHeight, arrow } = positionOnboarding(
    { left:0, right:320, top:0, bottom:276 },
    { width:320, height:480 },
    216,
  );
  assert.equal(arrow, 'top');
  assert.ok(top >= 276);
  assert.ok(maxHeight >= 96 && maxHeight < 216);
  assert.equal(top + maxHeight, 468);
});


test('history controls expose independent action availability, safe copy and instance IDs', async () => {
 const labels={label:'History',undoLabel:'Undo <img>',redoLabel:'Redo'};
 const unavailable=await render(h(AuHistoryControls,labels));
 assert.equal((unavailable.match(/<button[^>]*disabled/g)??[]).length,2);
 assert.match(unavailable,/role="group" aria-label="History"/);
 assert.ok(unavailable.includes('Undo &lt;img&gt;')&&!unavailable.includes('<img>'));
 assert.ok(!unavailable.includes('aria-pressed'));
 for(const [canUndo,canRedo] of [[true,false],[false,true],[true,true]]){
  const html=await render(h(AuHistoryControls,{...labels,canUndo,canRedo,undoId:'undo',redoId:'redo'}));
  for(const [id,enabled]of [['undo',canUndo],['redo',canRedo]]){
   const button=html.match(new RegExp('<button[^>]*id="'+id+'"[^>]*>'))?.[0];
   assert.ok(button);assert.equal(/\bdisabled(?:[\s=>])/.test(button),!enabled);assert.match(button,/type="button"/);
  }
 }
 const allDisabled=await render(h(AuHistoryControls,{...labels,canUndo:true,canRedo:true,disabled:true}));
 assert.equal((allDisabled.match(/<button[^>]*disabled/g)??[]).length,2);
 const multiple=await render([h(AuHistoryControls,labels),h(AuHistoryControls,labels)]);
 const ids=[...multiple.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);assert.equal(new Set(ids).size,ids.length);
});


test('material pickers preserve consumer values, escaped labels, availability and shared photographic thumbnails', async () => {
 const items=[{value:'Bicolore',material:'pine',title:'Pin <img>'},{value:'Sombre',material:'walnut',title:'Noyer',disabled:true},{value:'Couleur unie',material:'solid',title:'Couleur'}];
 const html=await render([h(AuMaterialPicker,{label:'Arbre',modelValue:'Bicolore',items,color:'#123456'}),h(AuMaterialPicker,{label:'Couche',modelValue:'Couleur unie',items,color:'url(https://invalid.test/x)'})]);
 assert.ok(html.includes('Pin &lt;img&gt;')&&!html.includes('<img>'));
 assert.equal((html.match(/aria-pressed="true"/g)??[]).length,2);
 assert.equal((html.match(/<button[^>]*disabled/g)??[]).length,2);
 assert.ok(html.includes('fill="#123456"')&&html.includes('fill="#9ac8bb"'));
 assert.ok(!html.includes('https://invalid.test'));
 const images=[...html.matchAll(/<image[^>]*href="([^"]+)"/g)].map(m=>m[1]);
 assert.equal(images.length,4);assert.ok(images.every(url=>url.startsWith('data:image/jpeg;base64,')));
 assert.equal(images[0],images[2]);assert.equal(images[1],images[3]);assert.notEqual(images[0],images[1]);
 const disabled=await render(h(AuMaterialPicker,{label:'Matériau',modelValue:'Bicolore',items,disabled:true}));
 assert.equal((disabled.match(/<button[^>]*disabled/g)??[]).length,3);
 const unknown=await render(h(AuMaterialPicker,{label:'Matériau',modelValue:'old-value',items}));
 assert.ok(!unknown.includes('aria-pressed="true"'));
 const thumbnail=await render(h(AuMaterialThumbnail,{material:'solid',color:'#336699'}));
 assert.ok(thumbnail.includes('aria-hidden="true"')&&thumbnail.includes('fill="#336699"'));
});

 test('reference material surfaces retain translated names and single selection without changing default cards',async()=>{
 const {AuMaterialPicker,AuProgress}=await import('../dist/atomm-ui.js');
 const props={label:'Surface',modelValue:'pine',items:[{value:'pine',material:'pine',title:'Plywood'},{value:'walnut',material:'walnut',title:'Walnut'}]};
 const html=await render(h(AuMaterialPicker,{...props,appearance:'surface'}));assert.match(html,/au-material-picker-surface/);assert.match(html,/aria-label="Plywood"/);assert.match(html,/aria-pressed="true"/);assert.doesNotMatch(html,/au-example-card/);
 const progress=await render(h(AuProgress,{label:'Building',value:50,cancelLabel:'Cancel'}));assert.match(progress,/role="group"/);assert.match(progress,/role="progressbar"/);assert.match(progress,/>Cancel</);
 });


test('plain groups preserve heading associations without a decorative rule; legacy groups stay unchanged',async()=>{
 const plain=await render(h(AuFieldGroup,{id:'plain',title:'Dimensions',headingStyle:'plain'},()=>h(AuNumericField,{id:'plain-height',label:'Height',modelValue:80})));
 assert.match(plain,/aria-labelledby="plain-title"/);assert.match(plain,/for="plain-height"/);assert.ok(!plain.includes('class="au-group-rule"'));
 const legacy=await render(h(AuFieldGroup,{title:'Dimensions'},()=>''));assert.match(legacy,/class="au-group-rule"/);
 const reference=await render(h(AuFieldGroup,{id:'reference',title:'Dimensions',headingStyle:'reference'},()=>''));assert.match(reference,/au-field-group-reference/);assert.match(reference,/class="au-group-rule"/);assert.match(reference,/aria-labelledby="reference-title"/);
 const help=await render(h(AuSwitch,{id:'background',label:'Automatic background removal',help:'Try disabling',helpPlacement:'inline',modelValue:true}));assert.match(help,/au-label-help-inline/);assert.match(help,/for="background"/);assert.match(help,/aria-label="Automatic background removal"/);
});
test('file dropzone exposes one named native file action with disabled/loading/error states',async()=>{
 const base={id:'image',label:'Drop an image <here>',hint:'or click to choose',accept:'image/png,image/jpeg'};
 const html=await render(h(AuFileDropzone,base));assert.match(html,/type="file"/);assert.match(html,/accept="image\/png,image\/jpeg"/);assert.match(html,/aria-describedby="image-hint"/);assert.ok(!html.includes('<here>'));
 const compact=await render(h(AuFileDropzone,{...base,compact:true}));assert.match(compact,/au-file-dropzone-compact/);assert.match(compact,/type="file"/);assert.match(compact,/aria-describedby="image-hint"/);assert.doesNotMatch(html,/au-file-dropzone-compact/);
 const blocked=await render(h(AuFileDropzone,{...base,loading:true,error:'Choose a PNG'}));assert.match(blocked,/aria-busy="true"/);assert.match(blocked,/<button[^>]*disabled/);assert.match(blocked,/<input[^>]*disabled/);assert.match(blocked,/aria-describedby="image-hint image-error"/);assert.match(blocked,/role="alert"/);
});

test('clear and gold mirror acrylic have distinct thumbnails and accessible selection states',async()=>{
 const {AuMaterialPicker,AuMaterialThumbnail}=await import('../dist/atomm-ui.js');
 const html=await render(h(AuMaterialPicker,{label:'Matériau',modelValue:'gold-mirror-acrylic',appearance:'surface',items:[{value:'pine',material:'pine',title:'Bois'},{value:'acrylic',material:'acrylic',title:'Acrylique'},{value:'gold-mirror-acrylic',material:'gold-mirror-acrylic',title:'Acrylique miroir doré'}]}));
 assert.match(html,/<button\b(?=[^>]*aria-label="Acrylique")(?=[^>]*aria-pressed="false")[^>]*>/);
 assert.match(html,/<button\b(?=[^>]*aria-label="Acrylique miroir doré")(?=[^>]*aria-pressed="true")[^>]*>/);
 const thumbnail=await render(h(AuMaterialThumbnail,{material:'acrylic'}));assert.doesNotMatch(thumbnail,/<image/);assert.match(thumbnail,/fill-opacity=".65"/);
 const mirror=await render(h(AuMaterialThumbnail,{material:'gold-mirror-acrylic'}));assert.doesNotMatch(mirror,/<image/);assert.match(mirror,/#dbad4e/);
});
