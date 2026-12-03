import {createApp,h,onMounted,onBeforeUnmount,ref} from 'vue';
import {AuRoot,AuLayout,AuCard,AuPanelHeader,AuButton,AuSegmentedControl,AuSelect,AuSlider,AuNumericField,AuSwitch,AuExampleCard,AuDialog,createAtommVuetify} from '@timotf/atomm-ui';
import {PreviewStage,previewMeshes} from '@timotf/atomm-ui/three';
import '@timotf/atomm-ui/style.css';import '@timotf/atomm-ui/compact.css';
const q=new URLSearchParams(location.search);
if(q.has('a11y'))void import('./accessibility').then(module=>module.installAccessibilityAudit());
if(q.has('coarse')){const native=window.matchMedia.bind(window);window.matchMedia=query=>query==='(pointer: coarse) and (max-width: 767px)'?Object.assign(new EventTarget(),{matches:true,media:query,onchange:null,addListener(){},removeListener(){}}) as MediaQueryList:native(query);}
// This fixture simulates a reduced-motion preference without changing the OS.
if(q.has('reduce')){const native=window.matchMedia.bind(window);window.matchMedia=query=>query==='(prefers-reduced-motion: reduce)'?Object.assign(new EventTarget(),{matches:true,media:query,onchange:null,addListener(){},removeListener(){}}) as MediaQueryList:native(query);}

const App={setup(){
 const shown=ref(!q.has('zero')),half=ref(false),modal=ref(false),choice=ref('music'),number=ref('2.5'),range=ref(50),toggle=ref(true);
 const longDialog=q.has('long-dialog');
 const host=ref<HTMLElement>(),width=Number(q.get('width')??1280);let stage:PreviewStage|undefined,motion:((value:boolean)=>void)|undefined;
 onMounted(()=>{if(q.has('three')){stage=new PreviewStage(host.value!,()=>{});stage.setContent(previewMeshes({path:'M0 0H60V40H0Z',thickness:2}),{width:60,height:40,thickness:2});stage.setAppearance({material:'solid',color:'#4e7190'});stage.installExtension(context=>{motion=context.navigation.setMotionEnabled;return{continuous:false,dispose(){}};});(window as any).reviewStage=stage;}});
 onBeforeUnmount(()=>stage?.dispose());
 return()=>h('div',{class:'host',style:{width:width+'px'}},[h(AuRoot,{profile:'compact',direction:q.has('rtl')?'rtl':'ltr'},()=>h(AuLayout,{standard:!q.has('legacy'),...(q.has('no-lead')?{leadCollapsed:true}:{}),leadCollapsible:!q.has('no-lead'),leadLabel:'Templates',collapseLabel:'Collapse templates',expandLabel:'Expand templates'},{
  lead:()=>[h(AuButton,{},()=> 'Example'),...['Zoom','Toggle size','Resize','Rebuild','Rest','Motion','Dispose','Dialog'].map(action=>h(AuButton,{onClick:()=>{if(action==='Zoom')stage?.zoom(.88);if(action==='Toggle size')shown.value=!shown.value;if(action==='Resize')half.value=!half.value;if(action==='Rebuild')stage?.setContent(previewMeshes({path:'M0 0H60V40H0Z',thickness:3}),{width:60,height:40,thickness:3});if(action==='Rest')motion?.(false);if(action==='Motion')motion?.(true);if(action==='Dispose')stage?.dispose();if(action==='Dialog')modal.value=true;}},()=>action))],
  stage:()=>h('div',{class:'stage-host',ref:host,style:{display:shown.value?'block':'none',width:half.value?'70%':'100%'}},q.has('three')?[]:h('h1',{},'Canvas')),
  parameters:()=>[h(AuPanelHeader,{class:'au-parameters-header'},()=>[h('div',{class:'unit'},[h(AuSegmentedControl,{label:'Units',modelValue:'mm',items:[{value:'mm',title:'mm'},{value:'in',title:'in'}]})]),h(AuButton,{ghost:true},()=> 'Reset')]),h('div',{class:'au-parameters-content'},[h(AuCard,{id:'fixture',title:'Settings'},()=>[h(AuSelect,{native:true,id:'native-choice',label:'Native theme',modelValue:choice.value,items:[{value:'music',title:'Music'},{value:'theatre',title:'Theatre'},{value:'off',title:'Disabled',disabled:true}],'onUpdate:modelValue':(value:string)=>choice.value=value}),h(AuSelect,{id:'rich-choice',label:'Enriched theme',modelValue:choice.value,items:[{value:'music',title:'Music',color:'#567890'},{value:'off',title:'Disabled',disabled:true},{value:'theatre',title:'Theatre'},{value:'travel',title:'Travel'},{value:'z',title:'Zebra'}],'onUpdate:modelValue':(value:string)=>choice.value=value}),h(AuSlider,{id:'range',label:'Title size',modelValue:range.value,'onUpdate:modelValue':(value:number)=>range.value=value}),h(AuNumericField,{id:'numeric',label:'Width',modelValue:number.value,suffix:'mm','onUpdate:modelValue':(value:string)=>number.value=value}),h(AuSwitch,{id:'switch',label:'Show detail',modelValue:toggle.value,'onUpdate:modelValue':(value:boolean)=>toggle.value=value}),h(AuExampleCard,{title:'Selected example',active:true},()=>h('svg')),h('output',{id:'fixture-values'},[choice.value,number.value,String(toggle.value)].join('|')),h(AuDialog,{modelValue:modal.value,native:q.has('native-dialog'),framed:q.has('native-dialog'),persistent:q.has('persistent-dialog'),closeLabel:'Close dialog',appearance:q.has('reference-dialog')?'reference':undefined,maxWidth:q.has('reference-dialog')?undefined:480,title:'Restore project',text:'Continue working?','onUpdate:modelValue':(value:boolean)=>modal.value=value},{
   default:()=>longDialog
    ? Array.from({length:18},(_,index)=>h('p',`Step ${index+1}. Review the artwork and check the settings before continuing.`))
    : h(AuSelect,{id:'dialog-select',label:'Dialog theme',modelValue:choice.value,items:[{value:'music',title:'Music'},{value:'theatre',title:'Theatre'}],'onUpdate:modelValue':(value:string)=>choice.value=value}),
   actions:()=>[
    ...(longDialog?[h(AuButton,{},()=> 'Restart guide')]:[]),
    h(AuButton,{primary:true,onClick:()=>modal.value=false},()=> 'Continue'),
   ],
  })])]),h('footer',{class:'au-parameters-footer'},[h(AuButton,{block:true,primary:true},()=> 'Export')])],
 }))]);
}};
createApp(App).use(createAtommVuetify('en')).mount('#app');
